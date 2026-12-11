/* ===== LISTAGEM E CONTROLE DE DOCUMENTOS ===== */
/* ===== ABA: CONTROLE (tabela, filtros, menu de ações e exportação) ===== */

let documentosViewMode = 'lista';

function abrirHistoricoNormativoMenu(id){
  fecharMenusAcoes();
  if(typeof abrirHistoricoNormativos === 'function'){
    abrirHistoricoNormativos(id);
    return;
  }
  try {
    if(window.parent && window.parent !== window && typeof window.parent.abrirHistoricoNormativos === 'function'){
      window.parent.abrirHistoricoNormativos(id);
      return;
    }
  } catch(_) {}
  if(typeof verHistorico === 'function') verHistorico(id);
}

function definirModoDocumentos(modo){
  documentosViewMode = modo === 'quadro' ? 'quadro' : 'lista';
  renderDocumentos();
}

function renderKanbanDocumentos(visiveis){
  const ehSemNorm = d => Boolean(d.semNormativo || d.tipo === 'Sem normativo');
  const colunas = [
    { id: 'vigente', titulo: 'Vigente', classe: 'col-concluida', match: d => !ehSemNorm(d) && d.status === 'Vigente' },
    { id: 'alerta', titulo: 'A vencer', classe: 'col-andamento', match: d => !ehSemNorm(d) && d.status === 'Alerta' },
    { id: 'vencido', titulo: 'Vencido', classe: 'col-critica', match: d => !ehSemNorm(d) && d.status === 'Vencido' },
    { id: 'sem-normativo', titulo: 'Sem normativo', classe: 'col-neutra', match: d => ehSemNorm(d) }
  ];
  return `<div class="tarefas-kanban-grid cols-4" data-kanban-modulo="normativos">${colunas.map(col => {
    const itens = visiveis.filter(col.match);
    return `
      <section class="tarefas-kanban-col ${col.classe}">
        <header class="tarefas-kanban-head">
          <h4>${col.titulo}</h4>
          <span class="tarefas-kanban-qtd">${itens.length}</span>
        </header>
        <div class="tarefas-kanban-body">
          ${itens.length ? itens.map(d => {
            const semNorm = ehSemNorm(d);
            const seiTexto = semNorm ? 'Sem nº SEI' : `SEI ${formatarNumeroSei(d.sei) || 'Não informado'}`;
            const respTexto = [d.gestorNome, d.gestorSetor].filter(Boolean).join(' · ') || 'Responsável não informado';
            const vencTexto = d.data ? `Venc.: ${fmtData(d.data)}` : 'Sem vigência';
            const botoes = semNorm
              ? `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="verResumo(${argumentoJsHtml(d.id)})">Resumo</button><button type="button" class="tarefas-kbtn kbtn-pendente" onclick="editar(${argumentoJsHtml(d.id)})">Editar</button>`
              : (d.status === 'Vencido' || d.status === 'Alerta')
                ? `<button type="button" class="tarefas-kbtn kbtn-concluir" onclick="renovar(${argumentoJsHtml(d.id)})">Renovar</button><button type="button" class="tarefas-kbtn ${d.status === 'Vencido' ? 'kbtn-critico' : 'kbtn-andamento'}" onclick="notificarGestor(${argumentoJsHtml(d.id)})">Notificar</button>`
                : `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="verResumo(${argumentoJsHtml(d.id)})">Resumo</button><button type="button" class="tarefas-kbtn kbtn-pendente" onclick="renovar(${argumentoJsHtml(d.id)})">Renovar</button>`;
            return `
              <article class="tarefas-kanban-card ${!semNorm && d.status === 'Vigente' ? 'is-done' : ''}">
                <div class="tarefas-kanban-card-top">
                  <strong onclick="verResumo(${argumentoJsHtml(d.id)})" style="cursor:pointer" title="Ver resumo">${escapeHtml(d.nome)}</strong>
                  <button type="button" class="tarefas-kanban-edit-btn" onclick="editar(${argumentoJsHtml(d.id)})" title="Editar documento" aria-label="Editar documento">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                  </button>
                </div>
                <div class="tarefas-kanban-card-sub">${escapeHtml(seiTexto)} · ${escapeHtml(respTexto)}</div>
                <div class="tarefas-kanban-card-info">
                  <span class="tarefas-kanban-prio prio-baixa">${escapeHtml(d.tipo || 'Documento')}</span>
                  <span class="tarefas-kanban-prazo">${escapeHtml(vencTexto)}</span>
                </div>
                <div class="tarefas-kanban-card-actions">${botoes}</div>
              </article>
            `;
          }).join('') : '<div class="tarefas-kanban-vazio">Nenhum documento nesta etapa.</div>'}
        </div>
      </section>
    `;
  }).join('')}</div>`;
}

function renderDocumentos(){
  if(typeof fecharMenusAcoes === 'function') fecharMenusAcoes();
  const withStatus = docs.map(d => ({...d, status: calcularStatus(d)}));
  if(typeof renderDashboard === 'function') renderDashboard();
  if(typeof renderSetoresDocumentos === 'function') renderSetoresDocumentos();
  const totalDocumentos=document.getElementById('documentos-total');
  popularFiltroAno();

  const buscaTexto = (document.getElementById('busca-nome')?.value || '').trim().toLowerCase();
  const statusSelecionado = document.getElementById('filtro-status')?.value || 'todos';
  const tipoSelecionado = document.getElementById('filtro-tipo')?.value || '';
  const anoSelecionado = document.getElementById('filtro-ano')?.value || '';

  const assinaturaFiltros = JSON.stringify([
    buscaTexto,
    statusSelecionado,
    tipoSelecionado,
    anoSelecionado
  ]);

  if(assinaturaFiltros !== filtrosAnteriores){
    paginaAtual = 1;
    filtrosAnteriores = assinaturaFiltros;
  }

  let visiveis = unidadeSelecionadaDocumentos
    ? withStatus.filter(documentoPertenceUnidadeSelecionada)
    : withStatus;
  visiveis = statusSelecionado==='todos'
    ? visiveis
    : statusSelecionado==='atencao'
      ? visiveis.filter(d=>['Alerta','Vencido'].includes(d.status) || d.semNormativo || d.tipo==='Sem normativo')
      : visiveis.filter(d=>d.status===statusSelecionado);
  if(buscaTexto) visiveis = visiveis.filter(d => d.nome.toLowerCase().includes(buscaTexto));
  if(tipoSelecionado) visiveis = visiveis.filter(d => d.tipo === tipoSelecionado);
  if(anoSelecionado) visiveis = visiveis.filter(d => (d.dataVigencia || d.dataCriacao || d.data || '').slice(0,4) === anoSelecionado);
  if(totalDocumentos) totalDocumentos.textContent=`${visiveis.length} documento${visiveis.length===1?'':'s'}`;

  visiveis.sort((a,b)=> (a.data ? new Date(a.data) : Infinity) - (b.data ? new Date(b.data) : Infinity));

  const blocoFiltros = document.querySelector('.documentos-filtros-bloco');
  const cardLista = document.getElementById('documentos-lista-card');
  const wrapQuadro = document.getElementById('documentos-quadro-wrap');
  const emQuadro = documentosViewMode === 'quadro' && Boolean(wrapQuadro);
  if(blocoFiltros) blocoFiltros.classList.toggle('oculto', emQuadro);
  if(cardLista) cardLista.classList.toggle('oculto', emQuadro);
  if(wrapQuadro) {
    const todosOrdenados = [...withStatus].sort((a,b)=> (a.data ? new Date(a.data) : Infinity) - (b.data ? new Date(b.data) : Infinity));
    wrapQuadro.classList.toggle('oculto', !emQuadro);
    wrapQuadro.innerHTML = emQuadro ? renderKanbanDocumentos(todosOrdenados) : '';
  }

  const lista = document.getElementById('lista');

  if(withStatus.length === 0){
    if(typeof atualizarSelecaoVisivelRelatorio === 'function') atualizarSelecaoVisivelRelatorio('documentos', []);
    lista.innerHTML = `<div class="empty"><b>Nenhum documento aqui</b>Cadastre um documento para começar a acompanhar o prazo.</div>`;
    renderPaginacao(0);
    return;
  }

  if(visiveis.length === 0){
    if(typeof atualizarSelecaoVisivelRelatorio === 'function') atualizarSelecaoVisivelRelatorio('documentos', []);
    lista.innerHTML = `<div class="empty"><b>Nenhum documento encontrado</b>Tente ajustar a busca ou os filtros aplicados.</div>`;
    renderPaginacao(0);
    return;
  }

  const totalPaginas = Math.ceil(visiveis.length / ITENS_POR_PAGINA);
  if(paginaAtual > totalPaginas) paginaAtual = totalPaginas;

  const inicio = (paginaAtual - 1) * ITENS_POR_PAGINA;
  const documentosPagina = visiveis.slice(inicio, inicio + ITENS_POR_PAGINA);

  lista.innerHTML = documentosPagina.map(d => `
    <div class="row doc-row-clicavel" onclick="verResumo(${argumentoJsHtml(d.id)})">
      <label class="selecao-registro" onclick="event.stopPropagation()"><input type="checkbox" ${typeof relatorioSelecao!=='undefined'&&relatorioSelecao.documentos.has(d.id)?'checked':''} onchange="selecionarRegistroParaRelatorio('documentos',${argumentoJsHtml(d.id)},this.checked)" aria-label="Selecionar ${escapeHtml(d.nome)}"></label>
      <div class="doc-name-wrap">
        <div class="type-icon">${TYPE_INITIALS[d.tipo] || '--'}</div>
        <div>
          <div class="doc-name" title="${escapeHtml(d.nome)}">${escapeHtml(d.nome)}</div>
          <div class="doc-sei" title="${d.semNormativo || d.tipo === 'Sem normativo' ? '-' : `SEI ${escapeHtml(formatarNumeroSei(d.sei))}`}">${d.semNormativo || d.tipo === 'Sem normativo' ? '-' : `SEI ${escapeHtml(formatarNumeroSei(d.sei))}`}</div>
        </div>
      </div>
      <div class="doc-responsavel">${d.gestorNome
        ? `<div class="responsavel-nome" title="${escapeHtml(d.gestorNome)}">${escapeHtml(d.gestorNome)}</div>${d.gestorSetor ? `<div class="responsavel-setor" title="${escapeHtml(d.gestorSetor)}">${escapeHtml(d.gestorSetor)}</div>` : ''}`
        : '<span class="sem-responsavel">Não informado</span>'}</div>
      <div class="doc-type" title="${escapeHtml(d.tipo)}">${escapeHtml(d.tipo)}</div>
      <div class="doc-updated">${d.semNormativo || d.tipo === 'Sem normativo' ? '-' : d.ultimaAtualizacao ? fmtData(d.ultimaAtualizacao) : '-'}</div>
      <div class="doc-date">${d.data ? fmtData(d.data) : '-'}</div>
      <div>${d.semNormativo || d.tipo === 'Sem normativo' ? '-' : d.status ? `<span class="tag ${d.status==='Vigente'?'valido':d.status==='Alerta'?'alerta':'vencido'}">${statusLabel(d.status)}</span>` : '-'}</div>
      <div class="actions" onclick="event.stopPropagation()">
        <button class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml(d.id)})" aria-label="Ações">⋮</button>
        <div class="actions-dropdown" id="acoes-${escapeHtml(d.id)}">
          <button onclick="verResumo(${argumentoJsHtml(d.id)})">Resumo</button>
          ${d.semNormativo || d.tipo === 'Sem normativo' ? '' : `<button onclick="notificarGestor(${argumentoJsHtml(d.id)})">Notificar gestor</button>`}
          <button onclick="editar(${argumentoJsHtml(d.id)})">Editar</button>
          ${d.semNormativo || d.tipo === 'Sem normativo' ? '' : `<button class="renew" onclick="renovar(${argumentoJsHtml(d.id)})">Renovar vigência</button>`}
          <button onclick="abrirHistoricoNormativoMenu(${argumentoJsHtml(d.id)})">Histórico de mudanças</button>
          <div class="divider"></div>
          <button class="del" onclick="excluir(${argumentoJsHtml(d.id)})">Excluir</button>
        </div>
      </div>
    </div>
  `).join('');

  if(typeof atualizarSelecaoVisivelRelatorio === 'function') atualizarSelecaoVisivelRelatorio('documentos', documentosPagina);
  renderPaginacao(visiveis.length);
}

function renderPaginacao(totalItens){
  const paginacao = document.getElementById('paginacao');
  if(!paginacao) return;

  const totalPaginas = Math.ceil(totalItens / ITENS_POR_PAGINA);

  if(totalPaginas <= 1){
    paginacao.innerHTML = '';
    return;
  }

  let html = `
    <button
      class="pagina-btn pagina-seta"
      onclick="mudarPagina(-1)"
      ${paginaAtual === 1 ? 'disabled' : ''}
      aria-label="Página anterior">
      Anterior
    </button>
  `;

  for(let i = 1; i <= totalPaginas; i++){
    html += `
      <button
        class="pagina-btn ${i === paginaAtual ? 'active' : ''}"
        onclick="irParaPagina(${i})">
        ${i}
      </button>
    `;
  }

  html += `
    <button
      class="pagina-btn pagina-seta"
      onclick="mudarPagina(1)"
      ${paginaAtual === totalPaginas ? 'disabled' : ''}
      aria-label="Próxima página">
      Próximo
    </button>
  `;

  paginacao.innerHTML = html;
}

function alterarItensPorPagina(valor){
  const quantidade = Number(valor);
  if(!OPCOES_ITENS_POR_PAGINA.includes(quantidade)) return;
  ITENS_POR_PAGINA = quantidade;
  paginaAtual = 1;
  try{ localStorage.setItem(PAGINACAO_KEY, String(quantidade)); }catch(e){}
  renderDocumentos();
}

function limparFiltrosDocumentos(){
  const filtros={
    'busca-nome':'',
    'filtro-unidade-doc':'SETOR:TODAS',
    'filtro-status':'todos',
    'filtro-tipo':'',
    'filtro-ano':''
  };
  Object.entries(filtros).forEach(([id,valor])=>{
    const campo=document.getElementById(id);
    if(campo) campo.value=valor;
  });
  if(typeof abrirUnidadeDocumentos==='function') {
    abrirUnidadeDocumentos('SETOR:TODAS');
    if(typeof sincronizarSeletoresPersonalizados==='function') sincronizarSeletoresPersonalizados();
    return;
  }
  paginaAtual=1;
  filtrosAnteriores='';
  renderDocumentos();
}

document.addEventListener('DOMContentLoaded', () => {
  const seletor = document.getElementById('itens-por-pagina');
  if(seletor) seletor.value = String(ITENS_POR_PAGINA);
});

function mudarPagina(direcao){
  const totalItens = obterDocumentosVisiveis().length;
  const totalPaginas = Math.ceil(totalItens / ITENS_POR_PAGINA);
  const novaPagina = paginaAtual + direcao;

  if(novaPagina < 1 || novaPagina > totalPaginas) return;

  paginaAtual = novaPagina;
  renderDocumentos();

  const tabela = document.querySelector('.ledger');
  if(tabela){
    tabela.scrollIntoView({behavior:'smooth', block:'start'});
  }
}

function obterDocumentosVisiveis(){
  const withStatus = docs.map(d => ({...d, status: calcularStatus(d)}));
  const buscaTexto = (document.getElementById('busca-nome')?.value || '').trim().toLowerCase();
  const statusSelecionado = document.getElementById('filtro-status')?.value || 'todos';
  const tipoSelecionado = document.getElementById('filtro-tipo')?.value || '';
  const anoSelecionado = document.getElementById('filtro-ano')?.value || '';

  let visiveis = unidadeSelecionadaDocumentos
    ? withStatus.filter(documentoPertenceUnidadeSelecionada)
    : withStatus;
  visiveis = statusSelecionado === 'todos'
    ? visiveis
    : statusSelecionado === 'atencao'
      ? visiveis.filter(d => ['Alerta','Vencido'].includes(d.status) || d.semNormativo || d.tipo === 'Sem normativo')
      : visiveis.filter(d => d.status === statusSelecionado);

  if(buscaTexto) visiveis = visiveis.filter(d => d.nome.toLowerCase().includes(buscaTexto));
  if(tipoSelecionado) visiveis = visiveis.filter(d => d.tipo === tipoSelecionado);
  if(anoSelecionado){
    visiveis = visiveis.filter(d =>
      (d.dataVigencia || d.dataCriacao || d.data || '').slice(0,4) === anoSelecionado
    );
  }

  return visiveis;
}

function irParaPagina(pagina){
  paginaAtual = pagina;
  renderDocumentos();

  const tabela = document.querySelector('.ledger');
  if(tabela) tabela.scrollIntoView({behavior:'smooth', block:'start'});
}

// Popula o filtro de "Ano do documento" com os anos presentes nos documentos cadastrados,
// preservando a seleção atual sempre que possível
function popularFiltroAno(){
  const sel = document.getElementById('filtro-ano');
  if(!sel) return;
  const atual = sel.value;
  const anos = new Set();
  docs.filter(documentoPertenceUnidadeSelecionada).forEach(d => {
    const base = d.dataVigencia || d.dataCriacao || d.data;
    if(base) anos.add(base.slice(0,4));
  });
  const anosOrdenados = Array.from(anos).sort((a,b)=> b.localeCompare(a));
  sel.innerHTML = '<option value="">Todos</option>' + anosOrdenados.map(a=>`<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('');
  if(anosOrdenados.includes(atual)) sel.value = atual;
}
