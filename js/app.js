/* =============== PROTEÇÃO DE AÇÕES ADMINISTRATIVAS =============== */
// Ações de apagar, devolver e gerenciar estoque exigem esta senha.
// Registrar quem pegou ferramenta/veículo continua sem pedir senha.
const SENHA_GERENCIAMENTO = 'ronaldomprn';

function validarSenhaGerenciamento(){
  const senha = window.prompt('Digite a senha para realizar esta ação:');
  if(senha === SENHA_GERENCIAMENTO) return true;
  if(senha !== null) mostrarToast('Senha incorreta. A ação foi cancelada.', 'erro');
  return false;
}

/* =============== UTILITÁRIOS =============== */
const $ = id => document.getElementById(id);
const pad2 = n => String(n).padStart(2,'0');
const hoje = () => new Date().toISOString().slice(0,10);

// Escapa texto digitado pelo usuário antes de inserir no HTML
// (evita que nomes com < > & " ' quebrem a tela).
function esc(v){
  return String(v ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Data/hora atual no mesmo formato que sempre foi salvo no banco.
function carimboAgora(){
  const d = new Date();
  return { dia: pad2(d.getDate()), mes: pad2(d.getMonth()+1), ano: d.getFullYear(), hora: `${pad2(d.getHours())}:${pad2(d.getMinutes())}` };
}
const dataRetirada  = r => new Date(r.ano, r.mes-1, r.dia, ...r.hora.split(':'));
const dataDevolucao = r => new Date(r.devAno, r.devMes-1, r.devDia, ...r.devHora.split(':'));
const txtRetirada   = r => `${r.dia}/${r.mes}/${r.ano} ${r.hora}`;
const txtDevolucao  = r => `${r.devDia}/${r.devMes}/${r.devAno} ${r.devHora}`;

function formatarDuracao(ini, fim){
  const min = Math.floor(Math.max(0, fim - ini) / 60000);
  const dias = Math.floor(min/1440);
  const horas = Math.floor((min%1440)/60);
  const partes = [];
  if(dias) partes.push(dias+'d');
  if(horas) partes.push(horas+'h');
  partes.push((min%60)+'min');
  return partes.join(' ');
}
const tempoRegistro = r => r.devolvido ? formatarDuracao(dataRetirada(r), dataDevolucao(r)) : '—';

const BADGE_ABERTO    = '<span class="status-badge aberto">Em aberto</span>';
const BADGE_DEVOLVIDO = '<span class="status-badge devolvido">Devolvido</span> <span class="stamp">OK</span>';
const statusHtml = r => r.devolvido ? BADGE_DEVOLVIDO : BADGE_ABERTO;

function ordenarPorNome(lista){
  return [...lista].sort((a,b)=>String(a.nome||'').localeCompare(String(b.nome||''), 'pt-BR'));
}

// Mantém a opção que estava selecionada, se ela ainda existir.
function preencherSelect(sel, opcoesHtml, valorAnterior){
  sel.innerHTML = opcoesHtml;
  if([...sel.options].some(o=>o.value===valorAnterior)) sel.value = valorAnterior;
}
function opcoesFuncionarios(){
  const funcionarios = ordenarPorNome(dados.funcionarios);
  return funcionarios.length
    ? funcionarios.map(f=>`<option value="${esc(f.id)}">${esc(f.nome)}</option>`).join('')
    : `<option value="">— cadastre um funcionário —</option>`;
}
const linhaVazia = (colspan, texto) => `<tr><td colspan="${colspan}" class="empty-note">${texto}</td></tr>`;

/* =============== MODAL DE CONFIRMAÇÃO (substitui confirm()) =============== */
let _resolveModal = null;
async function confirmarAcao(mensagem){
  // Toda confirmação de ação protegida passa pela senha primeiro.
  if(!validarSenhaGerenciamento()) return false;
  if(_resolveModal) _resolveModal(false); // encerra uma confirmação anterior que tenha ficado pendente
  $('modal-message').textContent = mensagem;
  $('modal-overlay').classList.remove('hidden');
  return new Promise(resolve=>{ _resolveModal = resolve; });
}
function fecharModal(resultado){
  $('modal-overlay').classList.add('hidden');
  if(_resolveModal){ _resolveModal(resultado); _resolveModal = null; }
}

/* =============== TOAST (substitui alert()) =============== */
let _toastTimeout = null;
function mostrarToast(mensagem, tipo){
  let el = $('toast');
  if(!el){
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.className = 'toast' + (tipo ? ' ' + tipo : '');
  el.textContent = mensagem;
  clearTimeout(_toastTimeout);
  _toastTimeout = setTimeout(()=>el.remove(), 4200);
}

/* =============== NAVEGAÇÃO =============== */
const VIEWS = ['painel','funcionarios','planilha','frota'];
function mostrarView(view){
  VIEWS.forEach(v=>{
    $('view-'+v).classList.toggle('hidden', v!==view);
    $('btn-'+v).classList.toggle('active', v===view);
  });
  if(view==='planilha') renderPlanilha();
  if(view==='funcionarios') renderFuncionariosView();
  if(view==='frota') renderFrotaView();
}

/* =============== CARTÃO DE DOWNLOAD (link real, clicável) =============== */
let _urlDownload = null;
function fecharDownload(){
  const box = $('download-box');
  if(box) box.remove();
  if(_urlDownload){ URL.revokeObjectURL(_urlDownload); _urlDownload = null; } // libera a memória do arquivo anterior
}
function mostrarLinkDownload(blob, nomeArquivo, tipoLabel){
  fecharDownload();
  _urlDownload = URL.createObjectURL(blob);

  const box = document.createElement('div');
  box.id = 'download-box';
  box.className = 'download-box';
  box.innerHTML = `
    <div class="download-box-inner">
      <span>${tipoLabel} pronto — toque no botão abaixo para salvar:</span>
      <a href="${_urlDownload}" download="${esc(nomeArquivo)}" target="_blank" rel="noopener" class="download-link">Baixar ${esc(nomeArquivo)}</a>
      <button type="button" class="download-close" aria-label="Fechar">✕</button>
    </div>
  `;
  box.querySelector('.download-close').addEventListener('click', fecharDownload);
  document.body.appendChild(box);
}

/* =============== BACKUP COMPLETO (levar dados entre computadores) =============== */
function exportarBackup(){
  try{
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type:'application/json' });
    mostrarLinkDownload(blob, `backup-almoxarifado-${hoje()}.json`, 'Backup');
  }catch(e){
    console.error("Erro ao gerar backup:", e);
    mostrarToast('Não foi possível gerar o backup agora.', 'erro');
  }
}

async function importarBackup(ev){
  const arquivo = ev.target.files[0];
  ev.target.value = ''; // permite escolher o mesmo arquivo de novo depois, se precisar
  if(!arquivo) return;

  try{
    const novo = JSON.parse(await arquivo.text());
    if(!novo || !Array.isArray(novo.funcionarios) || !Array.isArray(novo.materiais) || !Array.isArray(novo.retiradas)){
      mostrarToast('Esse arquivo não parece ser um backup válido deste sistema.', 'erro');
      return;
    }
    const ok = await confirmarAcao('Importar este backup vai substituir todos os dados atuais deste computador pelos dados do arquivo. Deseja continuar?');
    if(!ok) return;

    dados = normalizarDados(novo); // backups antigos sem frota continuam funcionando
    await salvarEAtualizar();
    mostrarToast('Backup importado com sucesso. Os dados deste computador agora são os do arquivo.', 'sucesso');
  }catch(e){
    console.error("Erro ao importar backup:", e);
    mostrarToast('Não foi possível ler esse arquivo de backup. Confira se é o arquivo .json certo.', 'erro');
  }
}

function imprimirSecao(alvo){
  renderPlanilha();
  renderFuncionariosView();
  renderFrotaView();
  document.body.dataset.printAlvo = alvo;
  try{
    window.print();
  }catch(e){
    console.error("Erro ao imprimir:", e);
    mostrarToast('Não foi possível abrir a impressão automaticamente. Use Ctrl+P (ou Cmd+P) para imprimir esta página.', 'erro');
  }
}
window.addEventListener('afterprint', ()=>{ delete document.body.dataset.printAlvo; });

/* =============== RELÓGIO NO D1 =============== */
let _relogioAnterior = '';
function atualizarRelogio(){
  const c = carimboAgora();
  const html = `
    <div><span>${c.dia}</span><small>DIA</small></div>
    <div><span>${c.mes}</span><small>MÊS</small></div>
    <div><span>${c.ano}</span><small>ANO</small></div>
    <div><span>${c.hora}</span><small>HORA</small></div>
  `;
  if(html === _relogioAnterior) return; // só redesenha quando o minuto muda
  _relogioAnterior = html;
  $('relogio-retirada').innerHTML = html;
  $('relogio-retirada-frota').innerHTML = html;
}
setInterval(atualizarRelogio, 1000);

/* =============== RENDER GERAL =============== */
function renderTudo(){
  renderSelects();
  renderEstoqueChips();
  renderPosse();
  renderFuncionariosView();
  renderPlanilha();
  renderFrotaView();
  renderFrotaSelects();
  renderFrotaPosse();
  renderFrotaHistorico();
}

async function salvarEAtualizar(){
  await salvarDados();
  renderTudo();
}

function renderSelects(){
  const selF = $('sel-funcionario');
  const selM = $('sel-material');
  const materiais = ordenarPorNome(dados.materiais.filter(m=>m.disponivel>0));

  preencherSelect(selF, opcoesFuncionarios(), selF.value);
  preencherSelect(selM, materiais.length
    ? materiais.map(m=>`<option value="${esc(m.id)}">${esc(m.nome)} (${m.disponivel} disp.)</option>`).join('')
    : `<option value="">— sem materiais disponíveis —</option>`, selM.value);

  atualizarMaxQtd();
  document.querySelector('#form-retirada .primary').disabled = !dados.funcionarios.length || !materiais.length;
}

function atualizarMaxQtd(){
  const inpQ = $('inp-quantidade');
  const material = dados.materiais.find(m=>m.id===$('sel-material').value);
  if(material){
    inpQ.max = material.disponivel;
    if(Number(inpQ.value) > material.disponivel) inpQ.value = material.disponivel;
  }
}

function chipMaterial(m){
  const fora = !(m.disponivel>0);
  return `<div class="chip${fora ? ' rust' : ''}">
    <span>${esc(m.nome)} <small>${fora ? 0 : m.disponivel}/${m.total}</small></span>
    <button type="button" class="btn-sm" onclick="abrirGerenciarMaterial('${esc(m.id)}')" title="Remover unidades ou excluir">Gerenciar</button>
  </div>`;
}
function renderEstoqueChips(){
  const em = [], fora = [];
  ordenarPorNome(dados.materiais).forEach(m=>(m.disponivel>0 ? em : fora).push(m));
  const vazio = `<div class="empty-note">nada por aqui</div>`;
  $('lista-em-estoque').innerHTML = em.length ? em.map(chipMaterial).join('') : vazio;
  $('lista-fora-estoque').innerHTML = fora.length ? fora.map(chipMaterial).join('') : vazio;
}

// Cartão usado tanto em "Ferramentas em posse" quanto em "Veículos em uso".
function cartaoPosse(r, descricao, funcaoDevolucao){
  return `<div class="posse-card">
    <div class="info">
      <b>${esc(r.funcionarioNome)}</b> — ${descricao}
      <div class="meta">retirado em ${r.dia}/${r.mes}/${r.ano} às ${r.hora}</div>
    </div>
    <div class="acoes">
      <button type="button" class="devolver-btn" onclick="${funcaoDevolucao}('${esc(r.id)}')">Registrar devolução</button>
    </div>
  </div>`;
}

function renderPosse(){
  const ativos = dados.retiradas.filter(r=>!r.devolvido);
  $('lista-posse').innerHTML = ativos.length
    ? ativos.map(r=>cartaoPosse(r, `${esc(r.materialNome)} × ${r.quantidade}`, 'registrarDevolucao')).join('')
    : `<p class="empty-note">Nenhuma ferramenta em posse no momento.</p>`;
}

/* =============== VIEW: FUNCIONÁRIOS (todos, mesmo sem retiradas) =============== */
function resumoFuncionario(f){
  const retiradasFunc = dados.retiradas.filter(r=>r.funcionarioId===f.id);
  return { total: retiradasFunc.length, emPosse: retiradasFunc.filter(r=>!r.devolvido).length };
}

function renderFuncionariosView(){
  const tbody = document.querySelector('#tabela-funcionarios tbody');
  if(!dados.funcionarios.length){
    tbody.innerHTML = linhaVazia(4, 'Nenhum funcionário cadastrado ainda. Use o painel (D2) para cadastrar.');
    return;
  }
  tbody.innerHTML = ordenarPorNome(dados.funcionarios).map(f=>{
    const { total, emPosse } = resumoFuncionario(f);
    const situacao = emPosse>0
      ? `<span class="status-badge aberto">${emPosse} item(ns) em posse</span>`
      : `<span class="status-badge devolvido">Sem itens em posse</span>`;
    return `<tr>
      <td>${esc(f.nome)}</td>
      <td>${situacao}</td>
      <td>${total}</td>
      <td class="acoes-cell no-print"><button type="button" class="btn-sm danger" onclick="excluirFuncionario('${esc(f.id)}')">Excluir</button></td>
    </tr>`;
  }).join('');
}

/* =============== VIEW: FROTA =============== */
function renderFrotaView(){
  const tbody = document.querySelector('#tabela-frota tbody');
  if(!dados.carros.length){
    tbody.innerHTML = linhaVazia(4, 'Nenhum carro cadastrado ainda. Use o cadastro (F1) para cadastrar.');
    return;
  }
  tbody.innerHTML = [...dados.carros]
    .sort((a,b)=>String(a.modelo||'').localeCompare(String(b.modelo||''), 'pt-BR'))
    .map(c=>`<tr>
      <td>${esc(c.modelo)}</td>
      <td>${esc(c.nome || '—')}</td>
      <td>${esc(c.placa)}</td>
      <td class="acoes-cell no-print"><button type="button" class="btn-sm danger" onclick="excluirCarro('${esc(c.id)}')">Excluir</button></td>
    </tr>`).join('');
}

async function cadastrarCarro(){
  const modeloInp = $('inp-novo-carro-modelo');
  const nomeInp = $('inp-novo-carro-nome');
  const placaInp = $('inp-novo-carro-placa');
  const modelo = modeloInp.value.trim();
  const nome = nomeInp.value.trim();
  const placa = placaInp.value.trim().toUpperCase();
  if(!modelo || !placa){ mostrarToast('Informe ao menos o modelo e a placa do carro.', 'erro'); return; }
  if(dados.carros.some(c=>String(c.placa).toUpperCase()===placa)){
    mostrarToast('Já existe um carro cadastrado com essa placa.', 'erro'); return;
  }
  dados.carros.push({ id: uid(), modelo, nome, placa });
  modeloInp.value = ''; nomeInp.selectedIndex = 0; placaInp.value = '';
  await salvarEAtualizar();
  mostrarToast('Carro cadastrado com sucesso.', 'sucesso');
}

async function excluirCarro(id){
  const c = dados.carros.find(x=>x.id===id);
  if(!c) return;
  if(dados.retiradasFrota.some(r=>r.carroId===id && !r.devolvido)){
    mostrarToast('Atenção: este veículo está em uso. Registre a devolução antes de excluir.', 'erro');
    return;
  }
  const temHistorico = dados.retiradasFrota.some(r=>r.carroId===id);
  const ok = await confirmarAcao(temHistorico
    ? `Excluir "${c.modelo}" (placa ${c.placa}) do cadastro? O histórico de retirada/devolução será preservado. Deseja continuar?`
    : `Excluir "${c.modelo}" (placa ${c.placa}) do cadastro de frota? Essa ação não pode ser desfeita.`);
  if(!ok) return;
  dados.carros = dados.carros.filter(x=>x.id!==id);
  await salvarEAtualizar();
  mostrarToast('Carro excluído do cadastro.', 'sucesso');
}

/* =============== LIMPAR REGISTROS DEVOLVIDOS =============== */
// No fechamento do mês, limpa somente o que já foi devolvido.
// O que ainda está em aberto permanece registrado normalmente.
async function limparDevolvidos(chave, msg){
  const lista = dados[chave];
  if(!Array.isArray(lista) || lista.length===0){ mostrarToast(msg.vazio, 'erro'); return; }

  const devolvidos = lista.filter(r=>r.devolvido).length;
  const emAberto = lista.length - devolvidos;
  if(devolvidos===0){ mostrarToast(msg.semDevolvidos, 'erro'); return; }

  const ok = await confirmarAcao(msg.confirmar(devolvidos, emAberto));
  if(!ok) return;

  dados[chave] = dados[chave].filter(r=>!r.devolvido);
  await salvarEAtualizar();
  mostrarToast(msg.sucesso(devolvidos, emAberto), 'sucesso');
}

function limparRegistrosRetiradas(){
  return limparDevolvidos('retiradas', {
    vazio: 'Não há registros de retirada para limpar.',
    semDevolvidos: 'Não há registros devolvidos para limpar. As retiradas em aberto continuam na planilha.',
    confirmar: (d,a)=>`Limpar ${d} registro(s) já devolvido(s)?\n\nAs ${a} retirada(s) que ainda estão em aberto NÃO serão apagadas e continuarão aparecendo na planilha e em “Ferramentas em posse”.\n\nFuncionários, materiais e estoque também NÃO serão apagados. Faça um backup antes se quiser guardar o histórico deste mês.`,
    sucesso: (d,a)=>`Histórico limpo: ${d} devolvido(s) removido(s). ${a} retirada(s) em aberto permanecem.`
  });
}

function limparRegistrosRetiradasFrota(){
  return limparDevolvidos('retiradasFrota', {
    vazio: 'Não há registros de retirada de frota para limpar.',
    semDevolvidos: 'Não há registros de carros devolvidos para limpar. Os veículos em uso continuam registrados.',
    confirmar: (d,a)=>`Limpar ${d} registro(s) de veículo(s) já devolvido(s)?\n\nOs ${a} veículo(s) que ainda estão em aberto NÃO serão apagados e continuarão aparecendo na frota.\n\nCarros, funcionários e registros de ferramentas NÃO serão afetados. Faça um backup antes se quiser guardar o histórico deste mês.`,
    sucesso: (d,a)=>`Histórico da frota limpo: ${d} devolvido(s) removido(s). ${a} veículo(s) em aberto permanecem.`
  });
}

/* =============== VIEW: PLANILHA =============== */
function renderPlanilha(){
  const tbody = document.querySelector('#tabela-retiradas tbody');
  tbody.innerHTML = dados.retiradas.length
    ? [...dados.retiradas].reverse().map(r=>`<tr>
        <td>${esc(r.funcionarioNome)}</td>
        <td>${esc(r.materialNome)}</td>
        <td>${r.quantidade}</td>
        <td>${txtRetirada(r)}</td>
        <td>${statusHtml(r)}</td>
        <td>${r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno} às ${r.devHora}` : '—'}</td>
        <td>${tempoRegistro(r)}</td>
      </tr>`).join('')
    : linhaVazia(7, 'Nenhum registro ainda.');

  const tbodyEstoque = document.querySelector('#tabela-estoque tbody');
  tbodyEstoque.innerHTML = dados.materiais.length
    ? ordenarPorNome(dados.materiais).map(m=>`<tr>
        <td>${esc(m.nome)}</td><td>${m.total}</td><td>${m.disponivel}</td>
        <td>${m.disponivel>0 ? '<span class="status-badge devolvido">Em estoque</span>' : '<span class="status-badge aberto">Fora de estoque</span>'}</td>
        <td class="acoes-cell no-print"><button type="button" class="btn-sm" onclick="abrirGerenciarMaterial('${esc(m.id)}')">Gerenciar</button></td>
      </tr>`).join('')
    : linhaVazia(5, 'Nenhum material cadastrado.');
}

/* =============== GERENCIAR MATERIAL (adicionar / remover unidades / excluir) =============== */
const materialDoModal = () => dados.materiais.find(x=>x.id===$('modal-material-overlay').dataset.materialId);

// Lê a quantidade do modal; retorna null (e avisa) se não for um inteiro positivo.
function lerQtdModal(){
  const qtd = Number($('modal-material-qtd').value);
  if(!Number.isInteger(qtd) || qtd<=0){ mostrarToast('Informe uma quantidade inteira válida.', 'erro'); return null; }
  return qtd;
}

function abrirGerenciarMaterial(id){
  const m = dados.materiais.find(x=>x.id===id);
  if(!m) return;
  if(!validarSenhaGerenciamento()) return;
  const overlay = $('modal-material-overlay');
  overlay.dataset.materialId = id;
  $('modal-material-titulo').textContent = m.nome;
  $('modal-material-info').textContent = `Total cadastrado: ${m.total}  ·  Disponível agora: ${m.disponivel}`;
  const emPosse = m.total - m.disponivel;
  $('gm-total').textContent = m.total;
  $('gm-disponivel').textContent = m.disponivel;
  $('gm-posse').textContent = emPosse;

  // O campo fica sempre habilitado: mesmo com tudo em posse, ainda é possível ADICIONAR unidades.
  const inp = $('modal-material-qtd');
  inp.disabled = false;
  inp.value = 1;
  const aviso = $('modal-material-aviso');
  aviso.textContent = m.disponivel > 0
    ? (emPosse>0 ? `${emPosse} unidade(s) está(ão) em posse de funcionários e não pode(m) ser removida(s) até a devolução.` : '')
    : 'Todas as unidades estão em posse de funcionários. Aguarde a devolução para remover quantidade, ou exclua o material do cadastro.';
  aviso.classList.toggle('hidden', !aviso.textContent);
  overlay.classList.remove('hidden');
}

// Botões − / + ao lado do campo de quantidade (nunca abaixo de 1).
function ajustarQtdModal(delta){
  const inp = $('modal-material-qtd');
  inp.value = Math.max(1, (parseInt(inp.value, 10) || 0) + delta);
}

function fecharModalMaterial(){
  $('modal-material-overlay').classList.add('hidden');
}

async function adicionarQtdMaterialModal(){
  const m = materialDoModal();
  if(!m) return;
  const qtd = lerQtdModal();
  if(qtd===null) return;

  m.total += qtd;
  m.disponivel += qtd;
  await salvarDados();
  fecharModalMaterial();
  renderTudo();
  mostrarToast(`Estoque atualizado: +${qtd}x ${m.nome}.`, 'sucesso');
}

async function removerQtdMaterialModal(){
  const m = materialDoModal();
  if(!m) return;
  const qtd = lerQtdModal();
  if(qtd===null) return;
  if(qtd > m.disponivel){
    mostrarToast(`Só é possível remover até ${m.disponivel} unidade(s) — o restante está em posse de funcionários.`, 'erro');
    return;
  }

  const ok = await confirmarAcao(`Remover ${qtd}x "${m.nome}" do estoque? Essa ação não pode ser desfeita.`);
  if(!ok) return;

  m.total -= qtd;
  m.disponivel -= qtd;
  if(m.total <= 0) dados.materiais = dados.materiais.filter(x=>x.id!==m.id);
  await salvarDados();
  fecharModalMaterial();
  renderTudo();
  mostrarToast('Estoque atualizado.', 'sucesso');
}

async function excluirMaterialModal(){
  const m = materialDoModal();
  if(!m) return;

  const emPosse = m.total - m.disponivel;
  const ok = await confirmarAcao(emPosse>0
    ? `Atenção: ${emPosse} unidade(s) de "${m.nome}" está(ão) em posse de funcionários no momento. Excluir o material do cadastro não apaga o histórico de retiradas já feitas, mas ele deixará de aparecer nas listas de estoque e retirada. Deseja continuar?`
    : `Excluir "${m.nome}" do cadastro de materiais? Essa ação não pode ser desfeita.`);
  if(!ok) return;

  dados.materiais = dados.materiais.filter(x=>x.id!==m.id);
  await salvarDados();
  fecharModalMaterial();
  renderTudo();
  mostrarToast('Material excluído do cadastro.', 'sucesso');
}

/* =============== EXCLUIR FUNCIONÁRIO =============== */
async function excluirFuncionario(id){
  const f = dados.funcionarios.find(x=>x.id===id);
  if(!f) return;

  const { emPosse } = resumoFuncionario(f);
  const ok = await confirmarAcao(emPosse>0
    ? `Atenção: ${f.nome} está com ${emPosse} item(ns) em posse no momento. Excluir o cadastro não apaga o histórico de retiradas, mas ele deixará de aparecer nas listas de seleção. Deseja continuar?`
    : `Excluir "${f.nome}" do cadastro de funcionários? Essa ação não pode ser desfeita.`);
  if(!ok) return;

  dados.funcionarios = dados.funcionarios.filter(x=>x.id!==id);
  await salvarEAtualizar();
  mostrarToast('Funcionário excluído do cadastro.', 'sucesso');
}

/* =============== AÇÕES: CADASTRO =============== */
async function cadastrarMaterial(){
  const nomeInp = $('inp-novo-material');
  const qtdInp = $('inp-novo-qtd');
  const nome = nomeInp.value.trim();
  const qtd = Number(qtdInp.value);
  if(!nome || !Number.isInteger(qtd) || qtd<=0){ mostrarToast('Informe um nome e uma quantidade válida.', 'erro'); return; }

  const existente = dados.materiais.find(m=>String(m.nome).toLowerCase()===nome.toLowerCase());
  if(existente){
    existente.total += qtd;
    existente.disponivel += qtd;
  }else{
    dados.materiais.push({ id: uid(), nome, total: qtd, disponivel: qtd });
  }
  nomeInp.value = ''; qtdInp.value = 1;
  await salvarEAtualizar();
  mostrarToast('Material cadastrado com sucesso.', 'sucesso');
}

async function cadastrarFuncionario(){
  const inp = $('inp-novo-funcionario');
  const nome = inp.value.trim();
  if(!nome){ mostrarToast('Informe o nome do funcionário.', 'erro'); return; }
  if(dados.funcionarios.some(f=>String(f.nome).toLowerCase()===nome.toLowerCase())){
    mostrarToast('Esse funcionário já está cadastrado.', 'erro'); return;
  }
  dados.funcionarios.push({ id: uid(), nome });
  inp.value = '';
  await salvarEAtualizar();
  mostrarToast('Funcionário cadastrado com sucesso.', 'sucesso');
}

/* =============== AÇÕES: RETIRADA / DEVOLUÇÃO DE FERRAMENTAS =============== */
async function registrarRetirada(ev){
  ev.preventDefault();
  const qtdInp = $('inp-quantidade');
  const funcionario = dados.funcionarios.find(f=>f.id===$('sel-funcionario').value);
  const material = dados.materiais.find(m=>m.id===$('sel-material').value);
  const quantidade = Number(qtdInp.value);

  if(!funcionario || !material){ mostrarToast('Cadastre um funcionário e um material antes de registrar.', 'erro'); return; }
  if(!Number.isInteger(quantidade) || quantidade<=0 || quantidade>material.disponivel){
    mostrarToast('Quantidade inválida ou maior do que o disponível em estoque.', 'erro'); return;
  }

  material.disponivel -= quantidade;
  dados.retiradas.push({
    id: uid(),
    funcionarioId: funcionario.id,
    funcionarioNome: funcionario.nome,
    materialId: material.id,
    materialNome: material.nome,
    quantidade,
    ...carimboAgora(),
    devolvido: false,
    devDia:null, devMes:null, devAno:null, devHora:null
  });
  qtdInp.value = 1;
  await salvarEAtualizar();
  mostrarToast(`Retirada registrada: ${funcionario.nome} pegou ${quantidade}x ${material.nome}.`, 'sucesso');
}

// Preenche os campos de devolução (devDia, devMes, devAno, devHora).
function marcarDevolvido(registro){
  const c = carimboAgora();
  registro.devolvido = true;
  registro.devDia = c.dia; registro.devMes = c.mes; registro.devAno = c.ano; registro.devHora = c.hora;
}

async function registrarDevolucao(id){
  const registro = dados.retiradas.find(r=>r.id===id);
  if(!registro || registro.devolvido) return;

  const ok = await confirmarAcao(`Confirmar devolução de "${registro.materialNome}" por ${registro.funcionarioNome}?`);
  if(!ok || registro.devolvido) return;

  marcarDevolvido(registro);
  const material = dados.materiais.find(m=>m.id===registro.materialId);
  if(material) material.disponivel = Math.min(material.total, material.disponivel + registro.quantidade);

  await salvarEAtualizar();
  mostrarToast(`Devolução registrada: ${registro.materialNome} — ${registro.funcionarioNome}.`, 'sucesso');
}

/* =============== D1 — RETIRADA / DEVOLUÇÃO DE VEÍCULOS =============== */
function alternarD1(tipo){
  const ferramentas = tipo === 'ferramentas';
  $('form-retirada').classList.toggle('hidden', !ferramentas);
  $('form-retirada-frota').classList.toggle('hidden', ferramentas);
  $('d1-btn-ferramentas').classList.toggle('active', ferramentas);
  $('d1-btn-frota').classList.toggle('active', !ferramentas);
  if(!ferramentas) renderFrotaSelects();
}

function renderFrotaSelects(){
  const selF = $('sel-funcionario-frota');
  const selC = $('sel-carro-frota');
  const emUso = new Set(dados.retiradasFrota.filter(r=>!r.devolvido).map(r=>r.carroId));
  const disponiveis = dados.carros.filter(c=>!emUso.has(c.id));

  preencherSelect(selF, opcoesFuncionarios(), selF.value);
  preencherSelect(selC, disponiveis.length
    ? disponiveis.map(c=>`<option value="${esc(c.id)}">${esc(c.modelo)} — ${esc(c.placa)}${c.nome ? ` (${esc(c.nome)})` : ''}</option>`).join('')
    : `<option value="">— todos os veículos estão em uso —</option>`, selC.value);

  document.querySelector('#form-retirada-frota .primary').disabled = !dados.funcionarios.length || !disponiveis.length;
}

async function registrarRetiradaFrota(ev){
  ev.preventDefault();
  const funcionario = dados.funcionarios.find(f=>f.id===$('sel-funcionario-frota').value);
  const carro = dados.carros.find(c=>c.id===$('sel-carro-frota').value);
  if(!funcionario || !carro){ mostrarToast('Cadastre um funcionário e um veículo antes de registrar.', 'erro'); return; }
  if(dados.retiradasFrota.some(r=>r.carroId===carro.id && !r.devolvido)){
    mostrarToast('Esse veículo já está em uso.', 'erro'); return;
  }
  dados.retiradasFrota.push({
    id: uid(), carroId: carro.id, carroModelo: carro.modelo, carroNome: carro.nome || '', placa: carro.placa,
    funcionarioId: funcionario.id, funcionarioNome: funcionario.nome,
    devolvido: false, devolvidoPorId: null, devolvidoPorNome: null,
    ...carimboAgora(),
    devDia:null, devMes:null, devAno:null, devHora:null
  });
  await salvarEAtualizar();
  mostrarToast(`Retirada registrada: ${funcionario.nome} pegou ${carro.modelo} — ${carro.placa}.`, 'sucesso');
}

async function registrarDevolucaoFrota(id){
  const registro = dados.retiradasFrota.find(r=>r.id===id);
  if(!registro || registro.devolvido) return;
  const f = dados.funcionarios.find(x=>x.id===registro.funcionarioId);
  if(!f){ mostrarToast('O funcionário que pegou este veículo não está mais cadastrado.', 'erro'); return; }
  const ok = await confirmarAcao(`Confirmar devolução de "${registro.carroModelo} — ${registro.placa}" por ${f.nome}?`);
  if(!ok || registro.devolvido) return;

  marcarDevolvido(registro);
  registro.devolvidoPorId = f.id;
  registro.devolvidoPorNome = f.nome;
  await salvarEAtualizar();
  mostrarToast(`Devolução registrada: ${f.nome} devolveu ${registro.carroModelo} — ${registro.placa}.`, 'sucesso');
}

function renderFrotaPosse(){
  const ativos = dados.retiradasFrota.filter(r=>!r.devolvido);
  $('lista-posse-frota').innerHTML = ativos.length
    ? ativos.map(r=>cartaoPosse(r, `${esc(r.carroModelo)} · ${esc(r.placa)}`, 'registrarDevolucaoFrota')).join('')
    : '<p class="empty-note">Nenhum veículo em uso no momento.</p>';
}

function renderFrotaHistorico(){
  const tbody = document.querySelector('#tabela-retiradas-frota tbody');
  tbody.innerHTML = dados.retiradasFrota.length
    ? [...dados.retiradasFrota].reverse().map(r=>`<tr>
        <td>${esc(r.carroModelo)}${r.carroNome ? ` (${esc(r.carroNome)})` : ''}</td>
        <td>${esc(r.placa)}</td>
        <td>${esc(r.funcionarioNome)}</td>
        <td>${txtRetirada(r)}</td>
        <td>${statusHtml(r)}</td>
        <td>${r.devolvido ? txtDevolucao(r) : '—'}</td>
        <td>${tempoRegistro(r)}</td>
      </tr>`).join('')
    : linhaVazia(7, 'Nenhum registro de veículo ainda.');
}

/* =============== EXPORTAR EXCEL =============== */
function gerarExcel(abas, nomeArquivo, contexto){
  if(typeof XLSX === 'undefined'){
    mostrarToast('A biblioteca de Excel não carregou. Verifique sua conexão com a internet e tente novamente.', 'erro');
    return;
  }
  try{
    const wb = XLSX.utils.book_new();
    abas.forEach(([nome, linhas])=>XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas), nome));
    const wbout = XLSX.write(wb, { bookType:'xlsx', type:'array' });
    mostrarLinkDownload(new Blob([wbout], { type:'application/octet-stream' }), nomeArquivo, 'Excel');
  }catch(e){
    console.error(`Erro ao exportar Excel${contexto}:`, e);
    mostrarToast('Não foi possível gerar o arquivo Excel agora. Tente novamente.', 'erro');
  }
}

function exportarExcel(){
  gerarExcel([
    ["Retiradas", dados.retiradas.map(r=>({
      "Funcionário": r.funcionarioNome,
      "Material": r.materialNome,
      "Quantidade": r.quantidade,
      "Data retirada": `${r.dia}/${r.mes}/${r.ano}`,
      "Hora retirada": r.hora,
      "Status": r.devolvido ? "Devolvido" : "Em aberto",
      "Data devolução": r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno}` : "",
      "Hora devolução": r.devolvido ? r.devHora : ""
    }))],
    ["Estoque", dados.materiais.map(m=>({
      "Material": m.nome, "Quantidade total": m.total, "Disponível": m.disponivel,
      "Status": m.disponivel>0 ? "Em estoque" : "Fora de estoque"
    }))],
    ["Funcionarios", dados.funcionarios.map(f=>{
      const { total, emPosse } = resumoFuncionario(f);
      return { "Funcionário": f.nome, "Itens em posse agora": emPosse, "Total de retiradas já registradas": total };
    })]
  ], `almoxarifado-${hoje()}.xlsx`, '');
}

function exportarExcelFrota(){
  gerarExcel([
    ["Frota", dados.carros.map(c=>({ "Modelo": c.modelo, "Espaço": c.nome || '', "Placa": c.placa }))],
    ["Retiradas Frota", dados.retiradasFrota.map(r=>({
      "Veículo": r.carroModelo, "Espaço": r.carroNome || '', "Placa": r.placa,
      "Quem pegou": r.funcionarioNome, "Data retirada": `${r.dia}/${r.mes}/${r.ano}`, "Hora retirada": r.hora,
      "Status": r.devolvido ? "Devolvido" : "Em aberto", "Quem devolveu": r.devolvido ? (r.devolvidoPorNome || r.funcionarioNome) : '',
      "Data devolução": r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno}` : '', "Hora devolução": r.devolvido ? r.devHora : ''
    }))]
  ], `frota-${hoje()}.xlsx`, ' da frota');
}

/* =============== BAIXAR PDF (retiradas / estoque / funcionários / frota / tudo) =============== */
function baixarPDF(alvo){
  if(typeof window.jspdf === 'undefined'){
    mostrarToast('A biblioteca de PDF não carregou. Verifique sua conexão com a internet e tente novamente.', 'erro');
    return;
  }
  try{
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const geradoEm = new Date().toLocaleString('pt-BR');

    // Título + tabela com o mesmo visual em todos os relatórios.
    function tabela(titulo, head, linhas, fontSize = 9){
      doc.setFontSize(14);
      doc.setTextColor(0,0,0);
      doc.text(titulo, 14, 15);
      doc.setFontSize(9);
      doc.setTextColor(110,110,110);
      doc.text(`Gerado em ${geradoEm}`, 14, 21);
      doc.setTextColor(0,0,0);
      doc.autoTable({
        head: [head],
        body: linhas.length ? linhas : [head.map(()=>'—')],
        startY: 26, styles:{ fontSize }, headStyles:{ fillColor:[30,42,44] }
      });
    }

    const relatorios = {
      retiradas: ()=>tabela('Ficha de retiradas — Almoxarifado',
        ['Funcionário','Material','Qtd.','Retirada','Status','Devolução'],
        dados.retiradas.map(r=>[
          r.funcionarioNome, r.materialNome, String(r.quantidade), txtRetirada(r),
          r.devolvido ? 'Devolvido' : 'Em aberto', r.devolvido ? txtDevolucao(r) : '—'
        ])),
      estoque: ()=>tabela('Estoque — Almoxarifado',
        ['Material','Qtd. total','Disponível','Status'],
        ordenarPorNome(dados.materiais).map(m=>[m.nome, String(m.total), String(m.disponivel), m.disponivel>0 ? 'Em estoque' : 'Fora de estoque'])),
      funcionarios: ()=>tabela('Funcionários — Almoxarifado',
        ['Funcionário','Situação atual','Total de retiradas'],
        ordenarPorNome(dados.funcionarios).map(f=>{
          const { total, emPosse } = resumoFuncionario(f);
          return [f.nome, emPosse>0 ? `${emPosse} em posse` : 'Sem itens em posse', String(total)];
        })),
      frota: ()=>tabela('Frota de carros — Almoxarifado',
        ['Modelo','Espaço','Placa'],
        dados.carros.map(c=>[c.modelo, c.nome || '—', c.placa])),
      'frota-registros': ()=>tabela('Retiradas e devoluções de veículos — Almoxarifado',
        ['Veículo','Placa','Quem pegou','Retirada','Status','Devolução','Tempo'],
        dados.retiradasFrota.map(r=>[
          r.carroModelo, r.placa, r.funcionarioNome, txtRetirada(r),
          r.devolvido ? 'Devolvido' : 'Em aberto', r.devolvido ? txtDevolucao(r) : '—', tempoRegistro(r)
        ]), 8.5)
    };

    if(relatorios[alvo]) relatorios[alvo]();
    else { relatorios.retiradas(); doc.addPage(); relatorios.estoque(); }

    mostrarLinkDownload(doc.output('blob'), `almoxarifado-${alvo}-${hoje()}.pdf`, 'PDF');
  }catch(e){
    console.error("Erro ao gerar PDF:", e);
    mostrarToast('Não foi possível gerar o PDF agora. Tente novamente.', 'erro');
  }
}

/* =============== FECHAR MODAIS (Esc / clique fora) =============== */
document.addEventListener('keydown', e=>{
  if(e.key !== 'Escape') return;
  if(!$('modal-material-overlay').classList.contains('hidden')) fecharModalMaterial();
  else if(!$('modal-overlay').classList.contains('hidden')) fecharModal(false);
});
$('modal-material-overlay').addEventListener('click', e=>{ if(e.target === e.currentTarget) fecharModalMaterial(); });

/* =============== INIT =============== */
atualizarRelogio();
carregarDados();
