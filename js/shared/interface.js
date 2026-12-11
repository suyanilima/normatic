/* ===== INTERAÇÕES COMPARTILHADAS DA INTERFACE ===== */

function toast(html, kind){
  const t = document.getElementById('toast');
  t.innerHTML = html;
  t.className = kind || '';
  t.style.display = 'block';
  clearTimeout(t._timer);
  t._timer = setTimeout(()=> t.style.display='none', 4200);
}

let focoAntesDoModal = null;

function sincronizarBackdropModalPai(aberto){
  try {
    if(window.parent && window.parent !== window && window.parent.document?.body){
      const area = window.frameElement?.parentElement;
      if(area){
        if(aberto && !window.parent.document.body.classList.contains('iframe-modal-aberto')){
          area.style.minHeight = `${Math.max(320, window.frameElement.offsetHeight || 0)}px`;
        } else if(!aberto){
          area.style.minHeight = '';
        }
      }
      window.parent.document.documentElement.classList.toggle('iframe-modal-aberto', Boolean(aberto));
      window.parent.document.body.classList.toggle('iframe-modal-aberto', Boolean(aberto));
    }
  } catch(_) {}
}

function abrirModalElemento(id){
  const overlay = document.getElementById(id);
  if(!overlay) return;
  inicializarContadoresCaracteres(overlay);
  focoAntesDoModal = document.activeElement;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('modal-aberto');
  document.body.classList.add('modal-aberto');
  sincronizarBackdropModalPai(true);
  if(typeof sincronizarSeletoresPersonalizados === 'function') sincronizarSeletoresPersonalizados();
  requestAnimationFrame(() => overlay.querySelector('.modal')?.focus());
}

function fecharModalElemento(id){
  const overlay = document.getElementById(id);
  if(!overlay) return;
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  if(!document.querySelector('[id$="modal-overlay"].open')) {
    document.documentElement.classList.remove('modal-aberto');
    document.body.classList.remove('modal-aberto');
    sincronizarBackdropModalPai(false);
  }
  focoAntesDoModal?.focus?.();
  focoAntesDoModal = null;
}

document.addEventListener('keydown', event => {
  if(event.key !== 'Escape') return;
  const aberto = document.querySelector('[id$="modal-overlay"].open, [id^="modal-"][id$="-overlay"].open');
  if(!aberto) return;
  const fechadores = {
    'modal-overlay': 'fecharModal',
    'delete-modal-overlay': 'fecharModalExcluir',
    'delete-reuniao-modal-overlay': 'fecharModalExcluirReuniao',
    'delete-minuta-modal-overlay': 'fecharModalExcluirMinuta',
    'delete-registro-modal-overlay': 'cancelarConfirmacaoExclusao',
    'relatorio-modal-overlay': 'fecharRelatorio',
    'exportar-ata-modal-overlay': 'fecharModalExportarAta',
    'edit-reuniao-modal-overlay': 'fecharModalEditarReuniao',
    'cancelar-reuniao-modal-overlay': 'fecharCancelamentoReuniao',
    'agenda-dia-reuniao-modal-overlay': 'fecharAgendaDiaCalendario',
    'resumo-reuniao-modal-overlay': 'fecharResumoReuniao',
    'unidade-modal-overlay': 'fecharCadastroUnidade',
    'delete-unidade-modal-overlay': 'fecharExclusaoUnidade',
    'remarcar-reuniao-modal-overlay': 'fecharRemarcacaoReuniao',
    'tabela-minuta-modal-overlay': 'fecharConfiguracaoTabelaMinuta',
    'minuta-reuniao-modal-overlay': 'fecharModalMinutaReuniao',
    'modal-escolha-reuniao-overlay': 'fecharEscolhaCadastroReuniao',
    'modal-nova-reuniao-overlay': 'fecharModalNovaReuniao',
    'edit-modal-overlay': 'fecharModalEditar',
    'resumo-modal-overlay': 'fecharModalResumo',
    'notificar-modal-overlay': 'fecharModalNotificar',
    'historico-modal-overlay': 'fecharModalHistorico',
    'servidor-tre-modal-overlay': 'fecharModalServidorTre',
    'inventario-ficha-modal-overlay': 'fecharFichaSoftwareInventario',
    'detalhe-lista-modal-overlay': 'fecharModalDetalheLista'
  };
  const fechar = window[fechadores[aberto.id]];
  if(typeof fechar === 'function') fechar();
});

let _resolverConfirmacaoExclusao = null;

function pedirConfirmacaoExclusao({ titulo = 'Excluir registro?', mensagem = 'Tem certeza que deseja excluir este registro? Essa ação não pode ser desfeita.', textoBotao = 'Excluir' } = {}){
  const overlay = document.getElementById('delete-registro-modal-overlay');
  if(!overlay) return Promise.resolve(typeof window.confirm === 'function' ? window.confirm(mensagem) : true);
  if(_resolverConfirmacaoExclusao){
    const anterior = _resolverConfirmacaoExclusao;
    _resolverConfirmacaoExclusao = null;
    anterior(false);
  }
  const elTitulo = document.getElementById('confirm-exclusao-titulo');
  const elMensagem = document.getElementById('confirm-exclusao-mensagem');
  const elOk = document.getElementById('confirm-exclusao-ok');
  if(elTitulo) elTitulo.textContent = titulo;
  if(elMensagem) elMensagem.textContent = mensagem;
  if(elOk) elOk.textContent = textoBotao;
  abrirModalElemento('delete-registro-modal-overlay');
  return new Promise(resolve => { _resolverConfirmacaoExclusao = resolve; });
}

function confirmarConfirmacaoExclusao(){
  const resolver = _resolverConfirmacaoExclusao;
  _resolverConfirmacaoExclusao = null;
  fecharModalElemento('delete-registro-modal-overlay');
  if(resolver) resolver(true);
}

function cancelarConfirmacaoExclusao(){
  const resolver = _resolverConfirmacaoExclusao;
  _resolverConfirmacaoExclusao = null;
  fecharModalElemento('delete-registro-modal-overlay');
  if(resolver) resolver(false);
}

function inicializarLimpezaErrosCampos(){
  document.querySelectorAll('input, select, textarea').forEach(campo => {
    campo.addEventListener('input', () => limparErroCampo(campo));
    campo.addEventListener('change', () => limparErroCampo(campo));
  });
}

function escapeHtml(s){
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Primeiro serializa como string JavaScript, depois protege o atributo HTML.
// escapeHtml isoladamente não protege aspas interpretadas por um handler.
function argumentoJsHtml(valor){
  return escapeHtml(JSON.stringify(String(valor ?? '')).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'));
}

function atualizarContadorCampo(campo){
  if(!campo || campo.readOnly || campo.disabled || campo.type === 'hidden') return;
  const limite = Number(campo.maxLength);
  if(!Number.isFinite(limite) || limite <= 0) return;
  let contador = campo.nextElementSibling;
  if(!contador?.classList?.contains('contador-caracteres') && !contador?.classList?.contains('contador-caracteres-campo')){
    contador = document.createElement('div');
    contador.className = 'contador-caracteres-campo';
    contador.setAttribute('aria-live', 'polite');
    campo.insertAdjacentElement('afterend', contador);
  }
  const quantidade = String(campo.value || '').length;
  contador.textContent = `${quantidade}/${limite}`;
  contador.classList.toggle('proximo-limite', quantidade >= Math.ceil(limite * .9));
  campo.dataset.contadorCaracteres = 'ativo';
}

function inicializarContadoresCaracteres(raiz = document){
  raiz.querySelectorAll?.('textarea[maxlength]').forEach(atualizarContadorCampo);
}

document.addEventListener('input', evento => {
  if(evento.target?.matches?.('textarea[maxlength]')) atualizarContadorCampo(evento.target);
});

document.addEventListener('focusin', evento => {
  if(evento.target?.matches?.('textarea[maxlength]')) atualizarContadorCampo(evento.target);
});

function inicializarInterfaceCompartilhada(){
  inicializarLimpezaErrosCampos();
  inicializarContadoresCaracteres();
  if(typeof MutationObserver === 'function'){
    new MutationObserver(mudancas => mudancas.forEach(mudanca => mudanca.addedNodes.forEach(no => {
      if(no.nodeType !== 1) return;
      if(no.matches?.('textarea[maxlength]')) atualizarContadorCampo(no);
      inicializarContadoresCaracteres(no);
    }))).observe(document.body, {childList:true, subtree:true});
  }
}

function abrirModalDetalheLista({ titulo = 'Detalhes', subtitulo = '', corpoHtml = '', acoesHtml = '' } = {}) {
  const elTitulo = document.getElementById('detalhe-lista-titulo');
  const elSub = document.getElementById('detalhe-lista-subtitulo');
  const elCorpo = document.getElementById('detalhe-lista-corpo');
  const elAcoes = document.getElementById('detalhe-lista-acoes');
  if (elTitulo) elTitulo.textContent = titulo;
  if (elSub) {
    elSub.textContent = subtitulo;
    elSub.hidden = !subtitulo;
  }
  if (elCorpo) {
    elCorpo.innerHTML = corpoHtml;
    elCorpo.scrollTop = 0;
  }
  if (elAcoes) {
    elAcoes.innerHTML = `${acoesHtml}<button type="button" class="secondary" onclick="fecharModalDetalheLista()">Fechar</button>`;
  }
  abrirModalElemento('detalhe-lista-modal-overlay');
}

function fecharModalDetalheLista() {
  fecharModalElemento('detalhe-lista-modal-overlay');
}

function renderToggleModoVisao(modoAtual, fnNome, rotuloAria, classeExtra = 'gestao-acao-direita') {
  const modo = modoAtual === 'quadro' ? 'quadro' : 'lista';
  return `<div class="tarefas-modo-toggle ${classeExtra}" role="group" aria-label="${escapeHtml(rotuloAria || 'Modo de exibição')}"><button type="button" class="${modo === 'lista' ? 'active' : ''}" onclick="${fnNome}('lista')"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>Lista</button><button type="button" class="${modo === 'quadro' ? 'active' : ''}" onclick="${fnNome}('quadro')"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/></svg>Quadro</button></div>`;
}

function baixarCsvRelatorio(nomeArquivo, cabecalhos, linhas) {
  const escaparCelula = v => {
    const s = String(v ?? '').replace(/\r?\n/g, ' ').trim();
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const corpo = [cabecalhos.map(escaparCelula).join(';'), ...linhas.map(l => l.map(escaparCelula).join(';'))].join('\r\n');
  const blob = new Blob(['\uFEFF' + corpo], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function imprimirHtmlRelatorio(titulo, subtitulo, cabecalhos, linhas) {
  const geradoEm = new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(titulo)}</title><style>
    body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a;margin:24px;font-size:12px}
    header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1351b4;padding-bottom:10px;margin-bottom:16px}
    h1{margin:0;font-size:18px;color:#102e5a}
    p{margin:3px 0 0;color:#475569;font-size:12px}
    .meta{text-align:right;color:#64748b;font-size:11px}
    table{width:100%;border-collapse:collapse;margin-top:8px}
    th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;vertical-align:top;word-break:break-word}
    th{background:#f1f5f9;font-size:11px;text-transform:uppercase;color:#334155}
    tr:nth-child(even) td{background:#f8fafc}
    @media print{body{margin:10mm}@page{size:landscape;margin:10mm}}
  </style></head><body>
    <header><div><h1>${escapeHtml(titulo)}</h1><p>${escapeHtml(subtitulo || '')}</p></div><div class="meta">Normatic · TRE-AC<br>Gerado em ${escapeHtml(geradoEm)}</div></header>
    <table><thead><tr>${cabecalhos.map(c => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(v => `<td>${escapeHtml(v ?? '—')}</td>`).join('')}</tr>`).join('')}</tbody></table>
  </body></html>`;
  const w = window.open('', '_blank', 'width=1100,height=760');
  if (!w) {
    if (typeof notify === 'function') notify('Permita pop-ups no navegador para gerar o PDF.');
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}

let _kanbanDragState = null;

function kanbanDragStart(event, modulo, id) {
  _kanbanDragState = { modulo, id };
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', `${modulo}:${id}`);
  }
  event.currentTarget?.classList?.add('is-dragging');
}

function kanbanDragEnd(event) {
  event.currentTarget?.classList?.remove('is-dragging');
  document.querySelectorAll('.tarefas-kanban-col.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
  _kanbanDragState = null;
}

function kanbanDragOver(event) {
  if (!_kanbanDragState) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  event.currentTarget?.classList?.add('is-drag-over');
}

function kanbanDragLeave(event) {
  if (!event.currentTarget?.contains?.(event.relatedTarget)) {
    event.currentTarget?.classList?.remove('is-drag-over');
  }
}

function kanbanDrop(event, modulo, novoStatus) {
  event.preventDefault();
  event.currentTarget?.classList?.remove('is-drag-over');
  if (!_kanbanDragState || _kanbanDragState.modulo !== modulo) return;
  const { id } = _kanbanDragState;
  _kanbanDragState = null;
  if (modulo === 'tarefas' && typeof changeStatus === 'function') changeStatus(id, novoStatus);
  else if (modulo === 'projetos' && typeof mudarStatusProjetoKanban === 'function') mudarStatusProjetoKanban(id, novoStatus);
  else if (modulo === 'auditorias' && typeof mudarStatusAuditoriaKanban === 'function') mudarStatusAuditoriaKanban(id, novoStatus);
  else if (modulo === 'inventario' && typeof mudarSituacaoInventarioKanban === 'function') mudarSituacaoInventarioKanban(id, novoStatus);
}
