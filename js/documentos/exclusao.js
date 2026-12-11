/* ===== EXCLUSAO ===== */

async function excluir(id){
  const doc = docs.find(d=>d.id===id);
  if(!doc) return;
  excluindoId = id;
  const fnConfirmar = typeof pedirConfirmacaoExclusao === 'function'
    ? pedirConfirmacaoExclusao
    : (window.parent && window.parent !== window && typeof window.parent.pedirConfirmacaoExclusao === 'function' ? window.parent.pedirConfirmacaoExclusao : null);
  if(fnConfirmar){
    const confirmado = await fnConfirmar({
      titulo: 'Excluir documento?',
      mensagem: `Tem certeza que deseja excluir "${doc.nome}"? Essa ação não pode ser desfeita.`,
      textoBotao: 'Excluir'
    });
    if(confirmado) await confirmarExclusao();
    else excluindoId = null;
    return;
  }
  document.getElementById('delete-doc-nome').textContent = doc.nome;
  abrirModalElemento('delete-modal-overlay');
}

function fecharModalExcluir(){
  fecharModalElemento('delete-modal-overlay');
  excluindoId = null;
}

async function confirmarExclusao(){
  const doc = docs.find(d=>d.id===excluindoId);
  if(!doc){ fecharModalExcluir(); return; }
  const anteriores = docs;
  docs = docs.filter(d=>d.id!==excluindoId);
  if(!await salvar()){
    docs = anteriores;
    return;
  }
  if(typeof registrarMudancaModulo === 'function'){
    const seiFmt = doc.sei && typeof formatarNumeroSei === 'function' ? formatarNumeroSei(doc.sei) : (doc.sei || '');
    registrarMudancaModulo('normativos', {
      registroId: doc.id,
      registroCodigo: seiFmt || doc.tipo,
      registroNome: doc.nome,
      acao: 'Exclusão',
      informacaoAlterada: 'Documento excluído',
      descricao: `Documento "${doc.nome}" (${doc.tipo || 'Normativo'}) removido do controle.${doc.gestorSetor ? ` Setor: ${doc.gestorSetor}.` : ''}`,
      responsavel: doc.gestorNome || 'Usuário',
      referencia: seiFmt
    });
  }
  renderDocumentos();
  fecharModalExcluir();
  toast(`<b>${escapeHtml(doc.nome)}</b> foi excluído.`, 'vencido');
}

let editandoId = null;

