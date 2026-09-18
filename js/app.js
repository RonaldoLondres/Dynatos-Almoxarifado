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

/* =============== MODAL DE CONFIRMAÇÃO (substitui confirm()) =============== */
let _resolveModal = null;
async function confirmarAcao(mensagem){
  // Toda confirmação de ação protegida passa pela senha primeiro.
  if(!validarSenhaGerenciamento()) return false;
  document.getElementById('modal-message').textContent = mensagem;
  document.getElementById('modal-overlay').classList.remove('hidden');
  return new Promise(resolve=>{ _resolveModal = resolve; });
}
function fecharModal(resultado){
  document.getElementById('modal-overlay').classList.add('hidden');
  if(_resolveModal){ _resolveModal(resultado); _resolveModal = null; }
}

/* =============== TOAST (substitui alert()) =============== */
let _toastTimeout = null;
function mostrarToast(mensagem, tipo){
  let el = document.getElementById('toast');
  if(!el){
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.className = 'toast' + (tipo ? (' ' + tipo) : '');
  el.textContent = mensagem;
  clearTimeout(_toastTimeout);
  _toastTimeout = setTimeout(()=>{ el.remove(); }, 4200);
}

/* =============== NAVEGAÇÃO =============== */
function mostrarView(view){
  document.getElementById('view-painel').classList.toggle('hidden', view!=='painel');
  document.getElementById('view-funcionarios').classList.toggle('hidden', view!=='funcionarios');
  document.getElementById('view-planilha').classList.toggle('hidden', view!=='planilha');
  document.getElementById('view-frota').classList.toggle('hidden', view!=='frota');
  document.getElementById('btn-painel').classList.toggle('active', view==='painel');
  document.getElementById('btn-funcionarios').classList.toggle('active', view==='funcionarios');
  document.getElementById('btn-planilha').classList.toggle('active', view==='planilha');
  document.getElementById('btn-frota').classList.toggle('active', view==='frota');
  if(view==='planilha') renderPlanilha();
  if(view==='funcionarios') renderFuncionariosView();
  if(view==='frota') renderFrotaView();
}

/* =============== BACKUP COMPLETO (levar dados entre computadores) =============== */
function exportarBackup(){
  try{
    const nomeArquivo = `backup-almoxarifado-${new Date().toISOString().slice(0,10)}.json`;
    const blob = new Blob([JSON.stringify(dados, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    mostrarLinkDownload(url, nomeArquivo, 'Backup');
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
    const texto = await arquivo.text();
    const novo = JSON.parse(texto);
    if(!novo || !Array.isArray(novo.funcionarios) || !Array.isArray(novo.materiais) || !Array.isArray(novo.retiradas)){
      mostrarToast('Esse arquivo não parece ser um backup válido deste sistema.', 'erro');
      return;
    }
    const ok = await confirmarAcao('Importar este backup vai substituir todos os dados atuais deste computador pelos dados do arquivo. Deseja continuar?');
    if(!ok) return;

    dados = novo;
    await salvarDados();
    renderTudo();
    mostrarToast('Backup importado com sucesso. Os dados deste computador agora são os do arquivo.', 'sucesso');
  }catch(e){
    console.error("Erro ao importar backup:", e);
    mostrarToast('Não foi possível ler esse arquivo de backup. Confira se é o arquivo .json certo.', 'erro');
  }
}

/* =============== CARTÃO DE DOWNLOAD (link real, clicável) =============== */
function mostrarLinkDownload(url, nomeArquivo, tipoLabel){
  const antigo = document.getElementById('download-box');
  if(antigo) antigo.remove();

  const box = document.createElement('div');
  box.id = 'download-box';
  box.className = 'download-box';
  box.innerHTML = `
    <div class="download-box-inner">
      <span>${tipoLabel} pronto — toque no botão abaixo para salvar:</span>
      <a href="${url}" download="${nomeArquivo}" target="_blank" rel="noopener" class="download-link">Baixar ${nomeArquivo}</a>
      <button class="download-close" onclick="document.getElementById('download-box').remove()" aria-label="Fechar">✕</button>
    </div>
  `;
  document.body.appendChild(box);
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
function atualizarRelogio(){
  const agora = new Date();
  const html = `
    <div><span>${String(agora.getDate()).padStart(2,'0')}</span><small>DIA</small></div>
    <div><span>${String(agora.getMonth()+1).padStart(2,'0')}</span><small>MÊS</small></div>
    <div><span>${agora.getFullYear()}</span><small>ANO</small></div>
    <div><span>${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}</span><small>HORA</small></div>
  `;
  const elFerramentas = document.getElementById('relogio-retirada');
  const elFrota = document.getElementById('relogio-retirada-frota');
  if(elFerramentas) elFerramentas.innerHTML = html;
  if(elFrota) elFrota.innerHTML = html;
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

function ordenarPorNome(lista){
  return [...lista].sort((a,b)=>String(a.nome||'').localeCompare(String(b.nome||''), 'pt-BR'));
}

function renderSelects(){
  const selF = document.getElementById('sel-funcionario');
  const selM = document.getElementById('sel-material');
  const fAtual = selF.value, mAtual = selM.value;

  const funcionarios = ordenarPorNome(dados.funcionarios);
  selF.innerHTML = funcionarios.length
    ? funcionarios.map(f=>`<option value="${f.id}">${f.nome}</option>`).join('')
    : `<option value="">— cadastre um funcionário —</option>`;

  const disponiveis = dados.materiais.filter(m=>m.disponivel>0);
  const materiaisDisponiveis = ordenarPorNome(disponiveis);
  selM.innerHTML = materiaisDisponiveis.length
    ? materiaisDisponiveis.map(m=>`<option value="${m.id}">${m.nome} (${m.disponivel} disp.)</option>`).join('')
    : `<option value="">— sem materiais disponíveis —</option>`;

  if([...selF.options].some(o=>o.value===fAtual)) selF.value = fAtual;
  if([...selM.options].some(o=>o.value===mAtual)) selM.value = mAtual;

  atualizarMaxQtd();
  document.querySelector('#form-retirada .primary').disabled = !funcionarios.length || !materiaisDisponiveis.length;
}

function atualizarMaxQtd(){
  const selM = document.getElementById('sel-material');
  const inpQ = document.getElementById('inp-quantidade');
  const material = dados.materiais.find(m=>m.id===selM.value);
  if(material){
    inpQ.max = material.disponivel;
    if(Number(inpQ.value) > material.disponivel) inpQ.value = material.disponivel;
  }
}

function renderEstoqueChips(){
  const em = [], fora = [];
  ordenarPorNome(dados.materiais).forEach(m=>(m.disponivel>0 ? em : fora).push(m));

  document.getElementById('lista-em-estoque').innerHTML = em.length
    ? em.map(m=>`<div class="chip">
        <span>${m.nome} <small>${m.disponivel}/${m.total}</small></span>
        <button type="button" class="chip-manage-btn" onclick="abrirGerenciarMaterial('${m.id}')" title="Remover unidades ou excluir">Gerenciar</button>
      </div>`).join('')
    : `<div class="empty-note">nada por aqui</div>`;

  document.getElementById('lista-fora-estoque').innerHTML = fora.length
    ? fora.map(m=>`<div class="chip rust">
        <span>${m.nome} <small>0/${m.total}</small></span>
        <button type="button" class="chip-manage-btn" onclick="abrirGerenciarMaterial('${m.id}')" title="Remover unidades ou excluir">Gerenciar</button>
      </div>`).join('')
    : `<div class="empty-note">nada por aqui</div>`;
}

function renderPosse(){
  const ativos = dados.retiradas.filter(r=>!r.devolvido);
  const el = document.getElementById('lista-posse');
  if(!ativos.length){ el.innerHTML = `<p class="empty-note">Nenhuma ferramenta em posse no momento.</p>`; return; }
  el.innerHTML = ativos.map(r=>`
    <div class="posse-card">
      <div class="info">
        <b>${r.funcionarioNome}</b> — ${r.materialNome} × ${r.quantidade}
        <div class="meta">retirado em ${r.dia}/${r.mes}/${r.ano} às ${r.hora}</div>
      </div>
      <div class="acoes">
        <button class="devolver-btn" onclick="registrarDevolucao('${r.id}')">Registrar devolução</button>
      </div>
    </div>
  `).join('');
}

/* =============== VIEW: FUNCIONÁRIOS (todos, mesmo sem retiradas) =============== */
function renderFuncionariosView(){
  const tbody = document.querySelector('#tabela-funcionarios tbody');
  if(!tbody) return;
  if(!dados.funcionarios.length){
    tbody.innerHTML = `<tr><td colspan="4" class="empty-note">Nenhum funcionário cadastrado ainda. Use o painel (D2) para cadastrar.</td></tr>`;
    return;
  }
  tbody.innerHTML = ordenarPorNome(dados.funcionarios)
    .map(f=>{
      const retiradasFunc = dados.retiradas.filter(r=>r.funcionarioId===f.id);
      const emPosse = retiradasFunc.filter(r=>!r.devolvido).length;
      const situacao = emPosse>0
        ? `<span class="status-badge aberto">${emPosse} item(ns) em posse</span>`
        : `<span class="status-badge devolvido">Sem itens em posse</span>`;
      return `<tr>
        <td>${f.nome}</td>
        <td>${situacao}</td>
        <td>${retiradasFunc.length}</td>
        <td class="acoes-cell no-print"><button type="button" class="table-action-btn danger" onclick="excluirFuncionario('${f.id}')">Excluir</button></td>
      </tr>`;
    }).join('');
}

/* =============== VIEW: FROTA =============== */
function renderFrotaView(){
  const tbody = document.querySelector('#tabela-frota tbody');
  if(!tbody) return;
  if(!dados.carros.length){
    tbody.innerHTML = `<tr><td colspan="4" class="empty-note">Nenhum carro cadastrado ainda. Use o cadastro (F1) para cadastrar.</td></tr>`;
    return;
  }
  tbody.innerHTML = [...dados.carros]
    .sort((a,b)=>a.modelo.localeCompare(b.modelo, 'pt-BR'))
    .map(c=>`<tr>
        <td>${c.modelo}</td>
        <td>${c.nome || '—'}</td>
        <td>${c.placa}</td>
        <td class="acoes-cell no-print"><button type="button" class="table-action-btn danger" onclick="excluirCarro('${c.id}')">Excluir</button></td>
      </tr>`).join('');
}

async function cadastrarCarro(){
  const modeloInp = document.getElementById('inp-novo-carro-modelo');
  const nomeInp = document.getElementById('inp-novo-carro-nome');
  const placaInp = document.getElementById('inp-novo-carro-placa');
  const modelo = modeloInp.value.trim();
  const nome = nomeInp.value.trim();
  const placa = placaInp.value.trim().toUpperCase();
  if(!modelo || !placa){ mostrarToast('Informe ao menos o modelo e a placa do carro.', 'erro'); return; }
  if(dados.carros.some(c=>c.placa.toUpperCase()===placa)){
    mostrarToast('Já existe um carro cadastrado com essa placa.', 'erro'); return;
  }
  dados.carros.push({ id: uid(), modelo, nome, placa });
  modeloInp.value=''; nomeInp.selectedIndex = 0; placaInp.value='';
  await salvarDados();
  renderTudo();
  mostrarToast('Carro cadastrado com sucesso.', 'sucesso');
}

async function excluirCarro(id){
  const c = dados.carros.find(x=>x.id===id);
  if(!c) return;
  const emUso = dados.retiradasFrota.some(r=>r.carroId===id && !r.devolvido);
  const historico = dados.retiradasFrota.some(r=>r.carroId===id);
  const aviso = emUso
    ? `Atenção: este veículo está em uso. Registre a devolução antes de excluir.`
    : historico
      ? `Excluir "${c.modelo}" (placa ${c.placa}) do cadastro? O histórico de retirada/devolução será preservado. Deseja continuar?`
      : `Excluir "${c.modelo}" (placa ${c.placa}) do cadastro de frota? Essa ação não pode ser desfeita.`;
  if(emUso){ mostrarToast(aviso, 'erro'); return; }
  const ok = await confirmarAcao(aviso);
  if(!ok) return;
  dados.carros = dados.carros.filter(x=>x.id!==id);
  await salvarDados();
  renderTudo();
  mostrarToast('Carro excluído do cadastro.', 'sucesso');
}

/* =============== EXPORTAR EXCEL — FROTA =============== */
function exportarExcelFrota(){
  if(typeof XLSX === 'undefined'){
    mostrarToast('A biblioteca de Excel não carregou. Verifique sua conexão com a internet e tente novamente.', 'erro');
    return;
  }
  const frotaSheet = dados.carros.map(c=>({
    "Modelo": c.modelo, "Espaço": c.nome || '', "Placa": c.placa
  }));
  const retiradasFrotaSheet = dados.retiradasFrota.map(r=>({
    "Veículo": r.carroModelo, "Espaço": r.carroNome || '', "Placa": r.placa,
    "Quem pegou": r.funcionarioNome, "Data retirada": `${r.dia}/${r.mes}/${r.ano}`, "Hora retirada": r.hora,
    "Status": r.devolvido ? "Devolvido" : "Em aberto", "Quem devolveu": r.devolvido ? (r.devolvidoPorNome || r.funcionarioNome) : '',
    "Data devolução": r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno}` : '', "Hora devolução": r.devolvido ? r.devHora : ''
  }));
  try{
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(frotaSheet), "Frota");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(retiradasFrotaSheet), "Retiradas Frota");
    const dataStr = new Date().toISOString().slice(0,10);
    const nomeArquivo = `frota-${dataStr}.xlsx`;
    const wbout = XLSX.write(wb, { bookType:'xlsx', type:'array' });
    const blob = new Blob([wbout], { type:'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    mostrarLinkDownload(url, nomeArquivo, 'Excel');
  }catch(e){
    console.error("Erro ao exportar Excel da frota:", e);
    mostrarToast('Não foi possível gerar o arquivo Excel agora. Tente novamente.', 'erro');
  }
}

function formatarDuracao(ini, fim){
  let ms = fim - ini;
  if(ms < 0) ms = 0;
  const min = Math.floor(ms/60000);
  const dias = Math.floor(min/1440);
  const horas = Math.floor((min%1440)/60);
  const minutos = min%60;
  let partes = [];
  if(dias) partes.push(dias+'d');
  if(horas) partes.push(horas+'h');
  partes.push(minutos+'min');
  return partes.join(' ');
}

async function limparRegistrosRetiradas(){
  if(!Array.isArray(dados.retiradas) || dados.retiradas.length===0){
    mostrarToast('Não há registros de retirada para limpar.', 'erro');
    return;
  }

  // No fechamento do mês, limpa somente o que já foi devolvido.
  // As retiradas ainda em aberto permanecem na planilha e continuam aparecendo em posse.
  const devolvidos = dados.retiradas.filter(r=>r.devolvido);
  const emAberto = dados.retiradas.filter(r=>!r.devolvido);

  if(devolvidos.length===0){
    mostrarToast('Não há registros devolvidos para limpar. As retiradas em aberto continuam na planilha.', 'erro');
    return;
  }

  const ok = await confirmarAcao(
    `Limpar ${devolvidos.length} registro(s) já devolvido(s)?\n\nAs ${emAberto.length} retirada(s) que ainda estão em aberto NÃO serão apagadas e continuarão aparecendo na planilha e em “Ferramentas em posse”.\n\nFuncionários, materiais e estoque também NÃO serão apagados. Faça um backup antes se quiser guardar o histórico deste mês.`
  );
  if(!ok) return;

  dados.retiradas = dados.retiradas.filter(r=>!r.devolvido);
  await salvarDados();
  renderTudo();
  mostrarToast(`Histórico limpo: ${devolvidos.length} devolvido(s) removido(s). ${emAberto.length} retirada(s) em aberto permanecem.`, 'sucesso');
}

async function limparRegistrosRetiradasFrota(){
  if(!Array.isArray(dados.retiradasFrota) || dados.retiradasFrota.length===0){
    mostrarToast('Não há registros de retirada de frota para limpar.', 'erro');
    return;
  }

  // Na frota, limpa somente os registros de veículos que já foram devolvidos.
  // Os carros que ainda estão em uso permanecem registrados normalmente.
  const devolvidos = dados.retiradasFrota.filter(r=>r.devolvido);
  const emAberto = dados.retiradasFrota.filter(r=>!r.devolvido);

  if(devolvidos.length===0){
    mostrarToast('Não há registros de carros devolvidos para limpar. Os veículos em uso continuam registrados.', 'erro');
    return;
  }

  const ok = await confirmarAcao(
    `Limpar ${devolvidos.length} registro(s) de veículo(s) já devolvido(s)?\n\nOs ${emAberto.length} veículo(s) que ainda estão em aberto NÃO serão apagados e continuarão aparecendo na frota.\n\nCarros, funcionários e registros de ferramentas NÃO serão afetados. Faça um backup antes se quiser guardar o histórico deste mês.`
  );
  if(!ok) return;

  dados.retiradasFrota = dados.retiradasFrota.filter(r=>!r.devolvido);
  await salvarDados();
  renderTudo();
  mostrarToast(`Histórico da frota limpo: ${devolvidos.length} devolvido(s) removido(s). ${emAberto.length} veículo(s) em aberto permanecem.`, 'sucesso');
}

function renderPlanilha(){
  const tbody = document.querySelector('#tabela-retiradas tbody');
  if(!tbody) return;
  if(!dados.retiradas.length){
    tbody.innerHTML = `<tr><td colspan="8" class="empty-note">Nenhum registro ainda.</td></tr>`;
  }else{
    tbody.innerHTML = [...dados.retiradas].reverse().map(r=>{
      const retiradaData = new Date(r.ano, r.mes-1, r.dia, ...r.hora.split(':'));
      let devolucaoTxt = '—', tempoTxt = '—', statusHtml;
      if(r.devolvido){
        devolucaoTxt = `${r.devDia}/${r.devMes}/${r.devAno} às ${r.devHora}`;
        const devolucaoData = new Date(r.devAno, r.devMes-1, r.devDia, ...r.devHora.split(':'));
        tempoTxt = formatarDuracao(retiradaData, devolucaoData);
        statusHtml = `<span class="status-badge devolvido">Devolvido</span> <span class="stamp">OK</span>`;
      }else{
        statusHtml = `<span class="status-badge aberto">Em aberto</span>`;
      }
      return `<tr>
        <td>${r.funcionarioNome}</td>
        <td>${r.materialNome}</td>
        <td>${r.quantidade}</td>
        <td>${r.dia}/${r.mes}/${r.ano} ${r.hora}</td>
        <td>${statusHtml}</td>
        <td>${devolucaoTxt}</td>
        <td>${tempoTxt}</td>
      </tr>`;
    }).join('');
  }

  const tbody2 = document.querySelector('#tabela-estoque tbody');
  if(tbody2){
    tbody2.innerHTML = dados.materiais.length
      ? ordenarPorNome(dados.materiais).map(m=>`<tr>
          <td>${m.nome}</td><td>${m.total}</td><td>${m.disponivel}</td>
          <td>${m.disponivel>0 ? '<span class="status-badge devolvido">Em estoque</span>' : '<span class="status-badge aberto">Fora de estoque</span>'}</td>
          <td class="acoes-cell no-print"><button type="button" class="table-action-btn" onclick="abrirGerenciarMaterial('${m.id}')">Gerenciar</button></td>
        </tr>`).join('')
      : `<tr><td colspan="5" class="empty-note">Nenhum material cadastrado.</td></tr>`;
  }
}

/* =============== GERENCIAR MATERIAL (remover unidades / excluir) =============== */
function abrirGerenciarMaterial(id){
  const m = dados.materiais.find(x=>x.id===id);
  if(!m) return;
  if(!validarSenhaGerenciamento()) return;
  const overlay = document.getElementById('modal-material-overlay');
  overlay.dataset.materialId = id;
  document.getElementById('modal-material-titulo').textContent = m.nome;
  document.getElementById('modal-material-info').textContent = `Total cadastrado: ${m.total}  ·  Disponível agora: ${m.disponivel}`;

  const inp = document.getElementById('modal-material-qtd');
  const emPosse = m.total - m.disponivel;
  const aviso = document.getElementById('modal-material-aviso');
  if(m.disponivel > 0){
    inp.disabled = false;
    inp.min = 1; inp.max = m.disponivel; inp.value = 1;
    aviso.textContent = emPosse>0 ? `${emPosse} unidade(s) está(ão) em posse de funcionários e não pode(m) ser removida(s) até a devolução.` : '';
  }else{
    inp.disabled = true; inp.value = 0;
    aviso.textContent = 'Todas as unidades estão em posse de funcionários. Aguarde a devolução para remover quantidade, ou exclua o material do cadastro.';
  }
  overlay.classList.remove('hidden');
}

function fecharModalMaterial(){
  document.getElementById('modal-material-overlay').classList.add('hidden');
}

async function adicionarQtdMaterialModal(){
  const overlay = document.getElementById('modal-material-overlay');
  const id = overlay.dataset.materialId;
  const m = dados.materiais.find(x=>x.id===id);
  if(!m) return;

  const qtd = Number(document.getElementById('modal-material-qtd').value);
  if(!Number.isInteger(qtd) || qtd<=0){ mostrarToast('Informe uma quantidade inteira válida.', 'erro'); return; }

  m.total += qtd;
  m.disponivel += qtd;
  await salvarDados();
  fecharModalMaterial();
  renderTudo();
  mostrarToast(`Estoque atualizado: +${qtd}x ${m.nome}.`, 'sucesso');
}

async function removerQtdMaterialModal(){
  const overlay = document.getElementById('modal-material-overlay');
  const id = overlay.dataset.materialId;
  const m = dados.materiais.find(x=>x.id===id);
  if(!m) return;

  const qtd = Number(document.getElementById('modal-material-qtd').value);
  if(!qtd || qtd<=0){ mostrarToast('Informe uma quantidade válida.', 'erro'); return; }
  if(qtd > m.disponivel){
    mostrarToast(`Só é possível remover até ${m.disponivel} unidade(s) — o restante está em posse de funcionários.`, 'erro');
    return;
  }

  const ok = await confirmarAcao(`Remover ${qtd}x "${m.nome}" do estoque? Essa ação não pode ser desfeita.`);
  if(!ok) return;

  m.total -= qtd;
  m.disponivel -= qtd;
  if(m.total <= 0){
    dados.materiais = dados.materiais.filter(x=>x.id!==id);
  }
  await salvarDados();
  fecharModalMaterial();
  renderTudo();
  mostrarToast('Estoque atualizado.', 'sucesso');
}

async function excluirMaterialModal(){
  const overlay = document.getElementById('modal-material-overlay');
  const id = overlay.dataset.materialId;
  const m = dados.materiais.find(x=>x.id===id);
  if(!m) return;

  const emPosse = m.total - m.disponivel;
  const aviso = emPosse>0
    ? `Atenção: ${emPosse} unidade(s) de "${m.nome}" está(ão) em posse de funcionários no momento. Excluir o material do cadastro não apaga o histórico de retiradas já feitas, mas ele deixará de aparecer nas listas de estoque e retirada. Deseja continuar?`
    : `Excluir "${m.nome}" do cadastro de materiais? Essa ação não pode ser desfeita.`;
  const ok = await confirmarAcao(aviso);
  if(!ok) return;

  dados.materiais = dados.materiais.filter(x=>x.id!==id);
  await salvarDados();
  fecharModalMaterial();
  renderTudo();
  mostrarToast('Material excluído do cadastro.', 'sucesso');
}

/* =============== EXCLUIR FUNCIONÁRIO =============== */
async function excluirFuncionario(id){
  const f = dados.funcionarios.find(x=>x.id===id);
  if(!f) return;

  const emPosse = dados.retiradas.filter(r=>r.funcionarioId===id && !r.devolvido).length;
  const aviso = emPosse>0
    ? `Atenção: ${f.nome} está com ${emPosse} item(ns) em posse no momento. Excluir o cadastro não apaga o histórico de retiradas, mas ele deixará de aparecer nas listas de seleção. Deseja continuar?`
    : `Excluir "${f.nome}" do cadastro de funcionários? Essa ação não pode ser desfeita.`;
  const ok = await confirmarAcao(aviso);
  if(!ok) return;

  dados.funcionarios = dados.funcionarios.filter(x=>x.id!==id);
  await salvarDados();
  renderTudo();
  mostrarToast('Funcionário excluído do cadastro.', 'sucesso');
}

/* =============== AÇÕES: CADASTRO =============== */
async function cadastrarMaterial(){
  const nomeInp = document.getElementById('inp-novo-material');
  const qtdInp = document.getElementById('inp-novo-qtd');
  const nome = nomeInp.value.trim();
  const qtd = Number(qtdInp.value);
  if(!nome || !qtd || qtd<=0){ mostrarToast('Informe um nome e uma quantidade válida.', 'erro'); return; }

  const existente = dados.materiais.find(m=>m.nome.toLowerCase()===nome.toLowerCase());
  if(existente){
    existente.total += qtd;
    existente.disponivel += qtd;
  }else{
    dados.materiais.push({ id: uid(), nome, total: qtd, disponivel: qtd });
  }
  nomeInp.value=''; qtdInp.value=1;
  await salvarDados();
  renderTudo();
  mostrarToast('Material cadastrado com sucesso.', 'sucesso');
}

async function cadastrarFuncionario(){
  const inp = document.getElementById('inp-novo-funcionario');
  const nome = inp.value.trim();
  if(!nome){ mostrarToast('Informe o nome do funcionário.', 'erro'); return; }
  if(dados.funcionarios.some(f=>f.nome.toLowerCase()===nome.toLowerCase())){
    mostrarToast('Esse funcionário já está cadastrado.', 'erro'); return;
  }
  dados.funcionarios.push({ id: uid(), nome });
  inp.value='';
  await salvarDados();
  renderTudo();
  mostrarToast('Funcionário cadastrado com sucesso.', 'sucesso');
}

/* =============== AÇÕES: RETIRADA / DEVOLUÇÃO =============== */
/* =============== FOTO DE CONFIRMAÇÃO (assinatura de quem pegou) =============== */
async function registrarRetirada(ev){
  ev.preventDefault();
  const selF = document.getElementById('sel-funcionario');
  const selM = document.getElementById('sel-material');
  const qtdInp = document.getElementById('inp-quantidade');
  const funcionario = dados.funcionarios.find(f=>f.id===selF.value);
  const material = dados.materiais.find(m=>m.id===selM.value);
  const quantidade = Number(qtdInp.value);

  if(!funcionario || !material){ mostrarToast('Cadastre um funcionário e um material antes de registrar.', 'erro'); return; }
  if(!quantidade || quantidade<=0 || quantidade>material.disponivel){
    mostrarToast('Quantidade inválida ou maior do que o disponível em estoque.', 'erro'); return;
  }
  const agora = new Date();
  const registro = {
    id: uid(),
    funcionarioId: funcionario.id,
    funcionarioNome: funcionario.nome,
    materialId: material.id,
    materialNome: material.nome,
    quantidade,
    dia: String(agora.getDate()).padStart(2,'0'),
    mes: String(agora.getMonth()+1).padStart(2,'0'),
    ano: agora.getFullYear(),
    hora: `${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`,
    devolvido: false,
    devDia:null, devMes:null, devAno:null, devHora:null
  };

  material.disponivel -= quantidade;
  dados.retiradas.push(registro);
  qtdInp.value = 1;
  await salvarDados();
  renderTudo();
  mostrarToast(`Retirada registrada: ${funcionario.nome} pegou ${quantidade}x ${material.nome}.`, 'sucesso');
}

async function registrarDevolucao(id){
  const registro = dados.retiradas.find(r=>r.id===id);
  if(!registro || registro.devolvido) return;

  const ok = await confirmarAcao(`Confirmar devolução de "${registro.materialNome}" por ${registro.funcionarioNome}?`);
  if(!ok) return;

  const agora = new Date();
  registro.devolvido = true;
  registro.devDia = String(agora.getDate()).padStart(2,'0');
  registro.devMes = String(agora.getMonth()+1).padStart(2,'0');
  registro.devAno = agora.getFullYear();
  registro.devHora = `${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`;

  const material = dados.materiais.find(m=>m.id===registro.materialId);
  if(material){
    material.disponivel = Math.min(material.total, material.disponivel + registro.quantidade);
  }

  await salvarDados();
  renderTudo();
  mostrarToast(`Devolução registrada: ${registro.materialNome} — ${registro.funcionarioNome}.`, 'sucesso');
}

/* =============== D1 — RETIRADA / DEVOLUÇÃO DE VEÍCULOS =============== */
function alternarD1(tipo){
  const ferramentas = tipo === 'ferramentas';
  document.getElementById('form-retirada').classList.toggle('hidden', !ferramentas);
  document.getElementById('form-retirada-frota').classList.toggle('hidden', ferramentas);
  document.getElementById('d1-btn-ferramentas').classList.toggle('active', ferramentas);
  document.getElementById('d1-btn-frota').classList.toggle('active', !ferramentas);
  if(!ferramentas) renderFrotaSelects();
}

function renderFrotaSelects(){
  const selF = document.getElementById('sel-funcionario-frota');
  const selC = document.getElementById('sel-carro-frota');
  if(!selF || !selC) return;
  const fAtual = selF.value, cAtual = selC.value;
  const funcionarios = ordenarPorNome(dados.funcionarios);
  selF.innerHTML = funcionarios.length
    ? funcionarios.map(f=>`<option value="${f.id}">${f.nome}</option>`).join('')
    : `<option value="">— cadastre um funcionário —</option>`;

  const emUso = new Set(dados.retiradasFrota.filter(r=>!r.devolvido).map(r=>r.carroId));
  const disponiveis = dados.carros.filter(c=>!emUso.has(c.id));
  selC.innerHTML = disponiveis.length
    ? disponiveis.map(c=>`<option value="${c.id}">${c.modelo} — ${c.placa}${c.nome ? ` (${c.nome})` : ''}</option>`).join('')
    : `<option value="">— todos os veículos estão em uso —</option>`;
  if([...selF.options].some(o=>o.value===fAtual)) selF.value=fAtual;
  if([...selC.options].some(o=>o.value===cAtual)) selC.value=cAtual;
  const btn = document.querySelector('#form-retirada-frota .primary');
  if(btn) btn.disabled = !dados.funcionarios.length || !disponiveis.length;
}

async function registrarRetiradaFrota(ev){
  ev.preventDefault();
  const funcionario = dados.funcionarios.find(f=>f.id===document.getElementById('sel-funcionario-frota').value);
  const carro = dados.carros.find(c=>c.id===document.getElementById('sel-carro-frota').value);
  if(!funcionario || !carro){ mostrarToast('Cadastre um funcionário e um veículo antes de registrar.', 'erro'); return; }
  if(dados.retiradasFrota.some(r=>r.carroId===carro.id && !r.devolvido)){
    mostrarToast('Esse veículo já está em uso.', 'erro'); return;
  }
  const agora = new Date();
  dados.retiradasFrota.push({
    id: uid(), carroId: carro.id, carroModelo: carro.modelo, carroNome: carro.nome || '', placa: carro.placa,
    funcionarioId: funcionario.id, funcionarioNome: funcionario.nome,
    devolvido: false, devolvidoPorId: null, devolvidoPorNome: null,
    dia:String(agora.getDate()).padStart(2,'0'), mes:String(agora.getMonth()+1).padStart(2,'0'), ano:agora.getFullYear(),
    hora:`${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`,
    devDia:null, devMes:null, devAno:null, devHora:null
  });
  await salvarDados();
  renderTudo();
  mostrarToast(`Retirada registrada: ${funcionario.nome} pegou ${carro.modelo} — ${carro.placa}.`, 'sucesso');
}

async function registrarDevolucaoFrota(id){
  const registro = dados.retiradasFrota.find(r=>r.id===id);
  if(!registro || registro.devolvido) return;
  const f = dados.funcionarios.find(x=>x.id===registro.funcionarioId);
  if(!f){ mostrarToast('O funcionário que pegou este veículo não está mais cadastrado.', 'erro'); return; }
  const ok = await confirmarAcao(`Confirmar devolução de "${registro.carroModelo} — ${registro.placa}" por ${f.nome}?`);
  if(!ok) return;
  const agora = new Date();
  registro.devolvido = true;
  registro.devolvidoPorId = f.id;
  registro.devolvidoPorNome = f.nome;
  registro.devDia=String(agora.getDate()).padStart(2,'0');
  registro.devMes=String(agora.getMonth()+1).padStart(2,'0');
  registro.devAno=agora.getFullYear();
  registro.devHora=`${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`;
  await salvarDados(); renderTudo();
  mostrarToast(`Devolução registrada: ${f.nome} devolveu ${registro.carroModelo} — ${registro.placa}.`, 'sucesso');
}

function renderFrotaPosse(){
  const el=document.getElementById('lista-posse-frota'); if(!el) return;
  const ativos=dados.retiradasFrota.filter(r=>!r.devolvido);
  if(!ativos.length){ el.innerHTML='<p class="empty-note">Nenhum veículo em uso no momento.</p>'; return; }
  el.innerHTML=ativos.map(r=>`<div class="posse-card">
    <div class="info"><b>${r.funcionarioNome}</b> — ${r.carroModelo} · ${r.placa}<div class="meta">retirado em ${r.dia}/${r.mes}/${r.ano} às ${r.hora}</div></div>
    <div class="acoes"><button class="devolver-btn" onclick="registrarDevolucaoFrota('${r.id}')">Registrar devolução</button></div>
  </div>`).join('');
}

function renderFrotaHistorico(){
  const tbody=document.querySelector('#tabela-retiradas-frota tbody'); if(!tbody) return;
  if(!dados.retiradasFrota.length){ tbody.innerHTML='<tr><td colspan="7" class="empty-note">Nenhum registro de veículo ainda.</td></tr>'; return; }
  tbody.innerHTML=[...dados.retiradasFrota].reverse().map(r=>{
    const ini=new Date(r.ano,r.mes-1,r.dia,...r.hora.split(':'));
    let dev='—', tempo='—', status='<span class="status-badge aberto">Em aberto</span>';
    if(r.devolvido){ const fim=new Date(r.devAno,r.devMes-1,r.devDia,...r.devHora.split(':')); dev=`${r.devDia}/${r.devMes}/${r.devAno} ${r.devHora}`; tempo=formatarDuracao(ini,fim); status='<span class="status-badge devolvido">Devolvido</span> <span class="stamp">OK</span>'; }
    return `<tr><td>${r.carroModelo}${r.carroNome?` (${r.carroNome})`:''}</td><td>${r.placa}</td><td>${r.funcionarioNome}</td><td>${r.dia}/${r.mes}/${r.ano} ${r.hora}</td><td>${status}</td><td>${dev}</td><td>${tempo}</td></tr>`;
  }).join('');
}

/* =============== EXPORTAR EXCEL =============== */
function exportarExcel(){
  if(typeof XLSX === 'undefined'){
    mostrarToast('A biblioteca de Excel não carregou. Verifique sua conexão com a internet e tente novamente.', 'erro');
    return;
  }
  const retiradasSheet = dados.retiradas.map(r=>({
    "Funcionário": r.funcionarioNome,
    "Material": r.materialNome,
    "Quantidade": r.quantidade,
    "Data retirada": `${r.dia}/${r.mes}/${r.ano}`,
    "Hora retirada": r.hora,
    "Status": r.devolvido ? "Devolvido" : "Em aberto",
    "Data devolução": r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno}` : "",
    "Hora devolução": r.devolvido ? r.devHora : ""
  }));
  const estoqueSheet = dados.materiais.map(m=>({
    "Material": m.nome, "Quantidade total": m.total, "Disponível": m.disponivel,
    "Status": m.disponivel>0 ? "Em estoque" : "Fora de estoque"
  }));
  const funcionariosSheet = dados.funcionarios.map(f=>{
    const retiradasFunc = dados.retiradas.filter(r=>r.funcionarioId===f.id);
    return {
      "Funcionário": f.nome,
      "Itens em posse agora": retiradasFunc.filter(r=>!r.devolvido).length,
      "Total de retiradas já registradas": retiradasFunc.length
    };
  });

  try{
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(retiradasSheet), "Retiradas");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(estoqueSheet), "Estoque");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(funcionariosSheet), "Funcionarios");
    const dataStr = new Date().toISOString().slice(0,10);
    const nomeArquivo = `almoxarifado-${dataStr}.xlsx`;
    const wbout = XLSX.write(wb, { bookType:'xlsx', type:'array' });
    const blob = new Blob([wbout], { type:'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    mostrarLinkDownload(url, nomeArquivo, 'Excel');
  }catch(e){
    console.error("Erro ao exportar Excel:", e);
    mostrarToast('Não foi possível gerar o arquivo Excel agora. Tente novamente.', 'erro');
  }
}

/* =============== BAIXAR PDF (retiradas / estoque / funcionários / tudo) =============== */
function baixarPDF(alvo){
  if(typeof window.jspdf === 'undefined'){
    mostrarToast('A biblioteca de PDF não carregou. Verifique sua conexão com a internet e tente novamente.', 'erro');
    return;
  }
  try{
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const geradoEm = new Date().toLocaleString('pt-BR');

    function titulo(texto){
      doc.setFontSize(14);
      doc.setTextColor(0,0,0);
      doc.text(texto, 14, 15);
      doc.setFontSize(9);
      doc.setTextColor(110,110,110);
      doc.text(`Gerado em ${geradoEm}`, 14, 21);
      doc.setTextColor(0,0,0);
    }

    function tabelaRetiradas(){
      titulo('Ficha de retiradas — Almoxarifado');
      const linhas = dados.retiradas.map(r=>[
        r.funcionarioNome, r.materialNome, String(r.quantidade),
        `${r.dia}/${r.mes}/${r.ano} ${r.hora}`,
        r.devolvido ? 'Devolvido' : 'Em aberto',
        r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno} ${r.devHora}` : '—'
      ]);
      doc.autoTable({
        head: [['Funcionário','Material','Qtd.','Retirada','Status','Devolução']],
        body: linhas.length ? linhas : [['—','—','—','—','—','—']],
        startY: 26, styles:{ fontSize:9 }, headStyles:{ fillColor:[30,42,44] }
      });
    }

    function tabelaEstoque(){
      titulo('Estoque — Almoxarifado');
      const linhas = ordenarPorNome(dados.materiais).map(m=>[
        m.nome, String(m.total), String(m.disponivel), m.disponivel>0 ? 'Em estoque' : 'Fora de estoque'
      ]);
      doc.autoTable({
        head: [['Material','Qtd. total','Disponível','Status']],
        body: linhas.length ? linhas : [['—','—','—','—']],
        startY: 26, styles:{ fontSize:9 }, headStyles:{ fillColor:[30,42,44] }
      });
    }

    function tabelaFuncionarios(){
      titulo('Funcionários — Almoxarifado');
      const linhas = ordenarPorNome(dados.funcionarios).map(f=>{
        const retiradasFunc = dados.retiradas.filter(r=>r.funcionarioId===f.id);
        const emPosse = retiradasFunc.filter(r=>!r.devolvido).length;
        return [f.nome, emPosse>0 ? `${emPosse} em posse` : 'Sem itens em posse', String(retiradasFunc.length)];
      });
      doc.autoTable({
        head: [['Funcionário','Situação atual','Total de retiradas']],
        body: linhas.length ? linhas : [['—','—','—']],
        startY: 26, styles:{ fontSize:9 }, headStyles:{ fillColor:[30,42,44] }
      });
    }

    function tabelaFrota(){
      titulo('Frota de carros — Almoxarifado');
      const linhas = dados.carros.map(c=>[c.modelo, c.nome || '—', c.placa]);
      doc.autoTable({
        head: [['Modelo','Espaço','Placa']],
        body: linhas.length ? linhas : [['—','—','—']],
        startY: 26, styles:{ fontSize:9 }, headStyles:{ fillColor:[30,42,44] }
      });
    }

    function tabelaFrotaRegistros(){
      titulo('Retiradas e devoluções de veículos — Almoxarifado');
      const linhas = dados.retiradasFrota.map(r=>[
        r.carroModelo, r.placa, r.funcionarioNome,
        `${r.dia}/${r.mes}/${r.ano} ${r.hora}`,
        r.devolvido ? 'Devolvido' : 'Em aberto',
        r.devolvido ? `${r.devDia}/${r.devMes}/${r.devAno} ${r.devHora}` : '—',
        r.devolvido ? formatarDuracao(new Date(r.ano,r.mes-1,r.dia,...r.hora.split(':')), new Date(r.devAno,r.devMes-1,r.devDia,...r.devHora.split(':'))) : '—'
      ]);
      doc.autoTable({
        head: [['Veículo','Placa','Quem pegou','Retirada','Status','Devolução','Tempo']],
        body: linhas.length ? linhas : [['—','—','—','—','—','—','—']],
        startY: 26, styles:{ fontSize:8.5 }, headStyles:{ fillColor:[30,42,44] }
      });
    }

    if(alvo === 'retiradas'){ tabelaRetiradas(); }
    else if(alvo === 'estoque'){ tabelaEstoque(); }
    else if(alvo === 'funcionarios'){ tabelaFuncionarios(); }
    else if(alvo === 'frota'){ tabelaFrota(); }
    else if(alvo === 'frota-registros'){ tabelaFrotaRegistros(); }
    else { tabelaRetiradas(); doc.addPage(); tabelaEstoque(); }

    const nomeArquivo = `almoxarifado-${alvo}-${new Date().toISOString().slice(0,10)}.pdf`;
    const blob = doc.output('blob');
    const url = URL.createObjectURL(blob);
    mostrarLinkDownload(url, nomeArquivo, 'PDF');
  }catch(e){
    console.error("Erro ao gerar PDF:", e);
    mostrarToast('Não foi possível gerar o PDF agora. Tente novamente.', 'erro');
  }
}

/* =============== INIT =============== */
atualizarRelogio();
carregarDados();
