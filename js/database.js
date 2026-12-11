/* =============== ESTADO / PERSISTÊNCIA =============== */
const STORAGE_KEY = "almoxarifado-dados-v1";
let dados = { funcionarios: [], materiais: [], retiradas: [], carros: [], retiradasFrota: [] };

// Detecta se a API window.storage (do ambiente Claude) está disponível.
function temWindowStorage(){
  return typeof window.storage !== 'undefined' && window.storage && typeof window.storage.get === 'function';
}

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

/* ---------- Firestore: banco de dados real e compartilhado ----------
   Todos os funcionários/computadores que abrirem o site apontam para o
   mesmo documento no Firestore, então os dados ficam sincronizados entre
   todos os aparelhos (não fica preso só neste navegador).
   localStorage continua sendo usado como cópia local, para o site ainda
   funcionar (em modo leitura do último estado salvo) se a internet cair. */
const FIRESTORE_COLECAO = 'almoxarifado';
const FIRESTORE_DOC = 'estado';
let _syncEmAndamento = false;

function refFirestore(){
  return dbFirestore ? dbFirestore.collection(FIRESTORE_COLECAO).doc(FIRESTORE_DOC) : null;
}

async function carregarDados(){
  let carregado = false;

  if(dbFirestore){
    try{
      const snap = await refFirestore().get();
      if(snap.exists){
        dados = normalizarDados(snap.data());
        carregado = true;
      }
    }catch(e){
      console.error("Erro ao carregar do Firestore — usando cópia local por enquanto:", e);
      mostrarToast('Não foi possível conectar ao banco de dados agora. Mostrando a última cópia salva neste aparelho.', 'erro');
    }
  }

  if(!carregado && temWindowStorage()){
    try{
      const r = await window.storage.get(STORAGE_KEY, false);
      if(r && r.value){ dados = normalizarDados(JSON.parse(r.value)); carregado = true; }
    }catch(e){ /* chave ainda não existe nesse ambiente */ }
  }

  if(!carregado){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(raw){ dados = normalizarDados(JSON.parse(raw)); }
    }catch(e){ /* localStorage indisponível ou vazio — usa estado inicial */ }
  }

  renderTudo();

  // Fica ouvindo o banco de dados: se alguém em outro computador/celular
  // registrar ou devolver algo, esta tela atualiza sozinha, sem precisar recarregar.
  if(dbFirestore){
    refFirestore().onSnapshot(snap=>{
      if(_syncEmAndamento) return; // evita re-renderizar por causa da própria gravação
      if(snap.exists){
        dados = normalizarDados(snap.data());
        try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(dados)); }catch(e){}
        renderTudo();
      }
    }, e=>console.error("Erro na sincronização em tempo real:", e));
  }
}

// O Firestore não aceita `undefined`/campos soltos fora de um objeto simples;
// isso garante que o formato sempre tenha as 5 listas esperadas.
function normalizarDados(obj){
  return {
    funcionarios: Array.isArray(obj && obj.funcionarios) ? obj.funcionarios : [],
    materiais: Array.isArray(obj && obj.materiais) ? obj.materiais : [],
    retiradas: Array.isArray(obj && obj.retiradas) ? obj.retiradas : [],
    carros: Array.isArray(obj && obj.carros) ? obj.carros : [],
    retiradasFrota: Array.isArray(obj && obj.retiradasFrota) ? obj.retiradasFrota : []
  };
}

async function salvarDados(){
  let salvouAlgum = false;

  if(dbFirestore){
    try{
      _syncEmAndamento = true;
      await refFirestore().set(dados);
      salvouAlgum = true;
    }catch(e){
      console.error("Erro ao salvar no Firestore:", e);
      const provavelmenteRegra = e && (e.code === 'permission-denied');
      mostrarToast(
        provavelmenteRegra
          ? 'O banco de dados recusou a gravação (regra de segurança do Firestore expirou/bloqueou). Fale com quem administra o Firebase.'
          : 'Não foi possível salvar no banco de dados compartilhado agora — salvo só neste aparelho por enquanto.',
        'erro'
      );
    }finally{
      setTimeout(()=>{ _syncEmAndamento = false; }, 400);
    }
  }

  if(temWindowStorage()){
    try{
      await window.storage.set(STORAGE_KEY, JSON.stringify(dados), false);
      salvouAlgum = true;
    }catch(e){ console.error("Erro ao salvar em window.storage:", e); }
  }
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dados));
    salvouAlgum = true;
  }catch(e){ console.error("Erro ao salvar em localStorage:", e); }

  if(!salvouAlgum){
    mostrarToast('Não foi possível salvar automaticamente. Exporte o Excel para não perder este registro.', 'erro');
  }
}
