/* Navegação única. Os motores existentes mantêm seus próprios dados e regras. */
MENU.splice(0,MENU.length,['dashboard','Dashboard'],['normativos','Normativos'],['auditorias','Acompanhamento de Auditoria'],['inventario','Inventário de Software'],['projetos','Projetos'],['tarefas','Tarefas'],['agenda','Agenda'],['reunioes','Reuniões'],['minutas','Atas'],['responsaveis','Responsáveis e acessos']);
const NAV_SECTIONS=[['PRINCIPAL',['dashboard']],['GOVERNANÇA',['normativos','auditorias','inventario']],['EXECUÇÃO',['projetos','tarefas']],['ALINHAMENTOS',['agenda','reunioes','minutas']],['GESTÃO',['responsaveis']]];
const renderAtividades = render;
const novoRegistroAtividade = newRecord;
const eventosAtividades = calendarEvents;
const visualizarAtividade = viewCalendarRecord;
const areaReunioes = document.getElementById('farol-reunioes');
for(const child of [...areaReunioes.children]) if(!child.classList.contains('view')) document.body.appendChild(child);
const content = document.getElementById('content');
const painelKicker = document.createElement('span');
painelKicker.className = 'painel-kicker'; painelKicker.textContent = 'Painel';
document.querySelector('.top > div').prepend(painelKicker);
content.after(areaReunioes);
const subnav = document.createElement('nav');
subnav.className = 'gestao-navegacao'; subnav.setAttribute('aria-label','Reuniões');
content.before(subnav);
const areaDocumentos = document.createElement('section');
areaDocumentos.className = 'documental-area'; areaDocumentos.hidden = true;
areaDocumentos.innerHTML = '<h3 id="documental-titulo">Normativos</h3><div class="documental-carregando" role="status">Carregando normativos...</div>';
content.before(areaDocumentos);
let frameDocumentos = null;
let modalDocumental = false;
let scrollAntesDoModal = 0;
let abaDocumental = 'acompanhamento';
let filtroAgenda = 'todos';
const CHAVE_SIDEBAR_RECOLHIDA = 'normatic:sidebar-recolhida';

function aplicarEstadoSidebar(recolhida) {
  document.body.classList.toggle('sidebar-recolhida', Boolean(recolhida));
  const btnInterno = document.getElementById('btn-recolher-sidebar');
  const btnExterno = document.getElementById('btn-toggle-sidebar');
  if (btnInterno) btnInterno.setAttribute('aria-expanded', String(!recolhida));
  if (btnExterno) btnExterno.setAttribute('aria-expanded', String(!recolhida));
}

function alternarSidebar() {
  const proxima = !document.body.classList.contains('sidebar-recolhida');
  aplicarEstadoSidebar(proxima);
  try { localStorage.setItem(CHAVE_SIDEBAR_RECOLHIDA, proxima ? '1' : '0'); } catch (_) {}
}

try {
  if (localStorage.getItem(CHAVE_SIDEBAR_RECOLHIDA) === '1') aplicarEstadoSidebar(true);
} catch (_) {}

let abaProjetos = 'visualizacao';
let abaTarefas = 'visualizacao';

function trocarAbaProjetos(aba) {
  abaProjetos = aba === 'cadastro' ? 'cadastro' : 'visualizacao';
  if (typeof projetoDetalheId !== 'undefined') projetoDetalheId = null;
  render();
}

function trocarAbaTarefas(aba) {
  abaTarefas = aba === 'cadastro' ? 'cadastro' : 'visualizacao';
  render();
}

function renderFormularioTarefaInline() {
  const responsaveis = (DATA.responsaveis || []).filter(p => p.ativo !== 'Não');
  const projetos = DATA.projetos || [];
  return `
    <section class="card auditoria-form-card">
      <div class="auditoria-form-head">
        <div>
          <h3>Cadastrar nova tarefa</h3>
          <p class="muted">Preencha os detalhes da tarefa para distribuir e acompanhar entregas no modo Lista ou Quadro.</p>
        </div>
      </div>
      <form id="form-tarefa-inline" class="auditoria-form" onsubmit="salvarTarefaInline(event)">
        <div class="auditoria-field">
          <label for="tar-inline-titulo">Título da tarefa <span class="required-mark">*</span></label>
          <input id="tar-inline-titulo" type="text" maxlength="160" placeholder="Descreva a tarefa de forma objetiva" required>
        </div>
        <div class="auditoria-grid-2">
          <div class="auditoria-field">
            <label for="tar-inline-projeto">Projeto</label>
            <select id="tar-inline-projeto">
              <option value="">Sem projeto</option>
              ${projetos.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}
            </select>
          </div>
          <div class="auditoria-field">
            <label for="tar-inline-responsavel">Responsável</label>
            <select id="tar-inline-responsavel">
              <option value="">Sem responsável</option>
              ${responsaveis.map(p => `<option value="${esc(p.nome)}">${esc(p.nome)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="auditoria-grid-3">
          <div class="auditoria-field">
            <label for="tar-inline-prioridade">Prioridade</label>
            <select id="tar-inline-prioridade">
              <option value="Baixa">Baixa</option>
              <option value="Média" selected>Média</option>
              <option value="Alta">Alta</option>
              <option value="Urgente">Urgente</option>
            </select>
          </div>
          <div class="auditoria-field">
            <label for="tar-inline-status">Status</label>
            <select id="tar-inline-status">
              <option value="A fazer" selected>Pendente</option>
              <option value="Em andamento">Em andamento</option>
              <option value="Concluída">Concluída</option>
            </select>
          </div>
          <div class="auditoria-field">
            <label for="tar-inline-prazo">Prazo</label>
            <input id="tar-inline-prazo" type="date" min="1900-01-01" max="9999-12-31">
          </div>
        </div>
        <div class="auditoria-field">
          <label for="tar-inline-obs">Observações</label>
          <textarea id="tar-inline-obs" rows="3" placeholder="Detalhes adicionais, orientações ou critérios de conclusão..."></textarea>
        </div>
        <div class="auditoria-form-actions">
          <button type="button" class="secondary" onclick="trocarAbaTarefas('visualizacao')">Cancelar</button>
          <button type="submit" class="primary" id="btn-salvar-tarefa-inline">Cadastrar tarefa</button>
        </div>
      </form>
    </section>
  `;
}

async function salvarTarefaInline(event) {
  event?.preventDefault();
  const titulo = document.getElementById('tar-inline-titulo')?.value.trim();
  if(!titulo) { notify('Informe o título da tarefa.'); return; }
  const payload = {
    titulo,
    projeto_id: document.getElementById('tar-inline-projeto')?.value || '',
    responsavel: document.getElementById('tar-inline-responsavel')?.value || '',
    prioridade: document.getElementById('tar-inline-prioridade')?.value || 'Média',
    status: document.getElementById('tar-inline-status')?.value || 'A fazer',
    prazo: document.getElementById('tar-inline-prazo')?.value || '',
    observacoes: document.getElementById('tar-inline-obs')?.value.trim() || ''
  };
  const tempId = `temporario-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  DATA.tarefas.push({ ...payload, id: tempId });
  abaTarefas = 'visualizacao';
  render();
  try {
    await FarolStorage.api('saveRecord', 'tarefas', payload);
    DATA = await FarolStorage.api('getData');
    render();
    notify('Tarefa cadastrada com sucesso.');
  } catch(error) {
    DATA.tarefas = DATA.tarefas.filter(t => t.id !== tempId);
    render();
    notify(error?.message || 'Não foi possível salvar a tarefa.');
  }
}

function renderFormularioProjetoInline() {
  const responsaveis = (DATA.responsaveis || []).filter(p => p.ativo !== 'Não');
  return `
    <section class="card auditoria-form-card">
      <div class="auditoria-form-head">
        <div>
          <h3>Cadastrar novo projeto</h3>
          <p class="muted">Preencha as informações do projeto para acompanhar prazos, responsáveis e tarefas vinculadas.</p>
        </div>
      </div>
      <form id="form-projeto-inline" class="auditoria-form" onsubmit="salvarProjetoInline(event)">
        <div class="auditoria-field">
          <label for="proj-inline-nome">Nome <span class="required-mark">*</span></label>
          <input id="proj-inline-nome" type="text" maxlength="160" placeholder="Digite o nome do projeto" required>
        </div>
        <div class="auditoria-field">
          <label for="proj-inline-objetivo">Descrição</label>
          <textarea id="proj-inline-objetivo" rows="3" placeholder="Objetivo e escopo do projeto..."></textarea>
        </div>
        <div class="auditoria-grid-2">
          <div class="auditoria-field">
            <label for="proj-inline-responsavel">Responsável</label>
            <select id="proj-inline-responsavel">
              <option value="">Sem responsável</option>
              ${responsaveis.map(p => `<option value="${esc(p.nome)}">${esc(p.nome)}</option>`).join('')}
            </select>
          </div>
          <div class="auditoria-field">
            <label for="proj-inline-prazo">Prazo</label>
            <input id="proj-inline-prazo" type="date" min="1900-01-01" max="9999-12-31">
          </div>
        </div>
        <div class="auditoria-grid-2">
          <div class="auditoria-field">
            <label for="proj-inline-prioridade">Prioridade</label>
            <select id="proj-inline-prioridade">
              <option value="Baixa">Baixa</option>
              <option value="Média" selected>Média</option>
              <option value="Alta">Alta</option>
              <option value="Urgente">Urgente</option>
            </select>
          </div>
          <div class="auditoria-field">
            <label for="proj-inline-status">Status</label>
            <select id="proj-inline-status">
              <option value="Ativo" selected>Ativo</option>
              <option value="Em andamento">Em andamento</option>
              <option value="Pausado">Pausado</option>
              <option value="Concluído">Concluído</option>
            </select>
          </div>
        </div>
        <div class="auditoria-form-actions">
          <button type="button" class="secondary" onclick="trocarAbaProjetos('visualizacao')">Cancelar</button>
          <button type="submit" class="primary" id="btn-salvar-projeto-inline">Cadastrar projeto</button>
        </div>
      </form>
    </section>
  `;
}

async function salvarProjetoInline(event) {
  event?.preventDefault();
  const nome = document.getElementById('proj-inline-nome')?.value.trim();
  if(!nome) { notify('Informe o nome do projeto.'); return; }
  const payload = {
    nome,
    objetivo: document.getElementById('proj-inline-objetivo')?.value.trim() || '',
    responsavel: document.getElementById('proj-inline-responsavel')?.value || '',
    prioridade: document.getElementById('proj-inline-prioridade')?.value || 'Média',
    status: document.getElementById('proj-inline-status')?.value || 'Ativo',
    prazo: document.getElementById('proj-inline-prazo')?.value || ''
  };
  const tempId = `temporario-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  DATA.projetos.push({ ...payload, id: tempId });
  abaProjetos = 'visualizacao';
  render();
  try {
    await FarolStorage.api('saveRecord', 'projetos', payload);
    DATA = await FarolStorage.api('getData');
    render();
    notify('Projeto cadastrado com sucesso.');
  } catch(error) {
    DATA.projetos = DATA.projetos.filter(p => p.id !== tempId);
    render();
    notify(error?.message || 'Não foi possível salvar o projeto.');
  }
}
let normativosViewMode = 'lista';
function definirModoNormativosPlataforma(modo) {
  normativosViewMode = modo === 'quadro' ? 'quadro' : 'lista';
  frameDocumentos?.contentWindow?.definirModoDocumentos?.(normativosViewMode);
  render();
}
function abrirDocumentos(aba) {
  abaDocumental = aba;
  if(!frameDocumentos) {
    frameDocumentos = document.createElement('iframe');
    frameDocumentos.id = 'normativos-frame'; frameDocumentos.className = 'normativos-frame';
    frameDocumentos.title = 'Gestão de normativos';
    const embutido = document.getElementById('normativos-embutidos')?.dataset.srcdoc;
    if(embutido) frameDocumentos.srcdoc = new TextDecoder().decode(Uint8Array.from(atob(embutido), c=>c.charCodeAt(0)));
    else frameDocumentos.src = 'normativos.html#' + aba;
    frameDocumentos.addEventListener('load', () => {
      const pronto=()=>{
        frameDocumentos.contentWindow?.setTab?.(abaDocumental,{semHistorico:true,plataforma:true});
        frameDocumentos.contentWindow?.definirModoDocumentos?.(normativosViewMode);
        areaDocumentos.classList.remove('documental-pendente');
      };
      const inicializacao=frameDocumentos.contentWindow?.NORMATIC_READY;
      if(inicializacao?.then) inicializacao.then(pronto).catch(erroDocumental);
      else frameDocumentos.contentWindow?.addEventListener('normatic:ready',pronto,{once:true});
    });
    areaDocumentos.classList.add('documental-pendente');
    areaDocumentos.appendChild(frameDocumentos);
  } else {
    frameDocumentos.contentWindow?.setTab?.(aba,{semHistorico:true,plataforma:true});
    frameDocumentos.contentWindow?.definirModoDocumentos?.(normativosViewMode);
  }
}
function erroDocumental() {
  const aviso=areaDocumentos.querySelector('.documental-carregando');
  if(aviso) aviso.textContent='Não foi possível carregar os normativos. Atualize a página e tente novamente.';
}
window.addEventListener('message', event => {
  if(event.source !== frameDocumentos?.contentWindow || event.origin !== location.origin || event.data?.canal !== 'normatic:documental') return;
  if(event.data.acao === 'altura' && Number.isFinite(event.data.altura)) {
    const modal = event.data.modal === true;
    frameDocumentos.style.height = (modal ? Math.max(360,innerHeight-100) : Math.min(20000,Math.max(160,event.data.altura))) + 'px';
    if(modal && !modalDocumental) {
      scrollAntesDoModal = scrollY;
      if(!document.body.classList.contains('iframe-modal-aberto')) frameDocumentos.scrollIntoView({block:'start'});
    }
    if(!modal && modalDocumental && !document.body.classList.contains('iframe-modal-aberto')) window.scrollTo({top:scrollAntesDoModal});
    modalDocumental = modal;
  }
  if(event.data.acao === 'navegar') {
    const route = {dashboard:'dashboard',acompanhamento:'normativos',cadastro:'novo-normativo'}[event.data.tab];
    if(route) go(route);
  }
});
function selecionarModoCadastro() { document.getElementById('cadastro-reuniao-form').classList.remove('oculto'); }
function setTab(tab) { go(tab === 'cadastro' ? 'cadastro-reuniao' : tab); }
function cabecalho(titulo) {
  document.getElementById('title').textContent = titulo;
  document.getElementById('crumb').textContent = titulo;
  document.getElementById('subtitle').textContent = '';
  document.getElementById('topbar-pagina').textContent = titulo;
  const atualizado=document.getElementById('topbar-atualizacao');
  if(atualizado) atualizado.textContent=page==='dashboard'||page==='acompanhamento'?`Atualizado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'';
}
function podeEditarPlataforma() {
  return !window.NormaticCloud?.enabled || ['admin', 'editor'].includes(window.NormaticCloud?.role);
}
render = function() {
  fecharMenusAcoes();
  const podeEditar = podeEditarPlataforma();
  const nomeDaAba=MENU.find(item=>item[0]===page)?.[1] || ({'novo-normativo':'Novo normativo','historico-normativos':'Normativos','cadastro-reuniao':'Nova reunião'})[page] || 'Painel';
  document.getElementById('topbar-pagina').textContent=nomeDaAba;
  const atualizadoTopo=document.getElementById('topbar-atualizacao');
  if(atualizadoTopo) atualizadoTopo.textContent=page==='dashboard'?`Atualizado em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}`:'';
  document.body.classList.toggle('painel-ativo', page === 'dashboard');
  document.body.classList.toggle('cadastro-ativo', page === 'novo-normativo');
  document.getElementById('subtitle').hidden = page !== 'novo-normativo';
  const reuniao = ['reunioes','minutas','cadastro-reuniao'].includes(page);
  const documental = ['normativos','novo-normativo'].includes(page);
  const historicoNormativos = page === 'historico-normativos';
  const gestao = ['reunioes','cadastro-reuniao'].includes(page);
  areaReunioes.hidden = !reuniao;
  areaDocumentos.hidden = !documental;
  document.getElementById('documental-titulo').hidden = true;
  content.hidden = reuniao || documental;
  const projetoAbertoDetalhe = page === 'projetos' && abaProjetos === 'visualizacao' && typeof projetoDetalheId !== 'undefined' && projetoDetalheId
    ? (DATA.projetos || []).find(x => x.id === projetoDetalheId) || null
    : null;
  const emCadastroNormativo = page === 'novo-normativo';
  const emCadastroProjeto = page === 'projetos' && abaProjetos === 'cadastro';
  const emCadastroTarefa = page === 'tarefas' && abaTarefas === 'cadastro';
  const emCadastroAuditoria = page === 'auditorias' && typeof abaAuditoria !== 'undefined' && abaAuditoria === 'cadastro';
  const emCadastroInventario = page === 'inventario' && typeof abaInventario !== 'undefined' && abaInventario === 'cadastro';
  const iconeDownload = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

  const headerActions = document.getElementById('page-extra-actions');
  if (headerActions) {
    let acoesTopoHtml = '';
    if (documental || historicoNormativos) {
      if (emCadastroNormativo) {
        acoesTopoHtml = `<button type="button" class="secondary page-action-btn" onclick="go('normativos')">← Voltar para Normativos</button>`;
      } else {
        const btnExportarTopo = page === 'normativos'
          ? `<button type="button" class="secondary page-action-btn page-action-export" onclick="frameDocumentos?.contentWindow?.prepararRelatorioDocumentosFiltrados?.()">${iconeDownload} Exportar relatório</button>`
          : '';
        const btnNovoNormTopo = podeEditar
          ? `<button type="button" class="primary page-action-btn" onclick="go('novo-normativo')">+ Novo normativo</button>`
          : '';
        acoesTopoHtml = `${btnExportarTopo}${btnNovoNormTopo}`;
      }
    } else if (page === 'auditorias') {
      if (emCadastroAuditoria) {
        acoesTopoHtml = `<button type="button" class="secondary page-action-btn" onclick="trocarAbaAuditoria('visualizacao')">← Voltar para Auditoria</button>`;
      } else {
        const btnExpAud = `<button type="button" class="secondary page-action-btn page-action-export" onclick="abrirExportacaoAuditoria()">${iconeDownload} Exportar relatório</button>`;
        const btnNovaAud = podeEditar ? `<button type="button" class="primary page-action-btn" onclick="trocarAbaAuditoria('cadastro')">+ Nova auditoria</button>` : '';
        acoesTopoHtml = `${btnExpAud}${btnNovaAud}`;
      }
    } else if (page === 'inventario') {
      if (emCadastroInventario) {
        acoesTopoHtml = `<button type="button" class="secondary page-action-btn" onclick="trocarAbaInventario('visualizacao')">← Voltar para Inventário</button>`;
      } else {
        const btnExpInv = `<button type="button" class="secondary page-action-btn page-action-export" onclick="abrirExportacaoInventario()">${iconeDownload} Exportar relatório</button>`;
        const btnNovoInv = podeEditar ? `<button type="button" class="primary page-action-btn" onclick="abrirCadastroNovoSoftware()">+ Novo software</button>` : '';
        acoesTopoHtml = `${btnExpInv}${btnNovoInv}`;
      }
    } else if (page === 'projetos' && !projetoAbertoDetalhe) {
      acoesTopoHtml = emCadastroProjeto
        ? `<button type="button" class="secondary page-action-btn" onclick="trocarAbaProjetos('visualizacao')">← Voltar para Projetos</button>`
        : (podeEditar ? `<button type="button" class="primary page-action-btn" onclick="trocarAbaProjetos('cadastro')">+ Novo projeto</button>` : '');
    } else if (page === 'tarefas') {
      acoesTopoHtml = emCadastroTarefa
        ? `<button type="button" class="secondary page-action-btn" onclick="trocarAbaTarefas('visualizacao')">← Voltar para Tarefas</button>`
        : (podeEditar ? `<button type="button" class="primary page-action-btn" onclick="trocarAbaTarefas('cadastro')">+ Nova tarefa</button>` : '');
    } else if (page === 'reunioes') {
      const btnExportarReu = `<button type="button" class="secondary page-action-btn page-action-export" onclick="exportarRelatorioReunioes()">${iconeDownload} Exportar relatório</button>`;
      const btnNovaReu = podeEditar
        ? `<button type="button" id="aba-cadastrar-reuniao" class="primary page-action-btn" onclick="abrirEscolhaCadastroReuniao()">+ Nova reunião</button>`
        : '';
      acoesTopoHtml = `${btnExportarReu}${btnNovaReu}`;
    } else if (page === 'minutas') {
      acoesTopoHtml = podeEditar
        ? `<button type="button" id="aba-cadastrar-reuniao" class="primary page-action-btn" onclick="abrirEscolhaCadastroReuniao()">+ Nova reunião</button>`
        : '';
    } else if (page === 'cadastro-reuniao') {
      acoesTopoHtml = `<button type="button" class="secondary page-action-btn" onclick="go('reunioes')">← Voltar para Reuniões</button>`;
    }
    headerActions.innerHTML = acoesTopoHtml;
    headerActions.hidden = !acoesTopoHtml;
  }

  const temAbasPadrao = (page === 'normativos' || historicoNormativos)
    || (page === 'projetos' && !projetoAbertoDetalhe && !emCadastroProjeto)
    || (page === 'tarefas' && !emCadastroTarefa);
  subnav.hidden = !temAbasPadrao;
  if(page === 'normativos' || historicoNormativos) {
    subnav.setAttribute('aria-label', 'Normativos');
    const modoNormativos = typeof normativosViewMode !== 'undefined' ? normativosViewMode : 'lista';
    const toggleNormativos = page === 'normativos' && typeof renderToggleModoVisao === 'function'
      ? renderToggleModoVisao(modoNormativos, 'definirModoNormativosPlataforma', 'Modo de exibição dos normativos')
      : '';
    subnav.innerHTML = `<button type="button" class="secondary ${page==='normativos'?'active':''}" ${page==='normativos'?'aria-current="page"':''} onclick="go('normativos')">Visualização</button><button type="button" class="secondary ${historicoNormativos?'active':''}" ${historicoNormativos?'aria-current="page"':''} onclick="abrirHistoricoNormativos()">Histórico de mudanças</button>${toggleNormativos}`;
  } else if(page === 'projetos' && !projetoAbertoDetalhe && !emCadastroProjeto) {
    subnav.setAttribute('aria-label', 'Projetos');
    const modoProj = typeof renderToggleModoVisao === 'function'
      ? renderToggleModoVisao(typeof projectViewMode !== 'undefined' ? projectViewMode : 'lista', 'definirModoProjetos', 'Modo de exibição dos projetos')
      : '';
    subnav.innerHTML = `<button type="button" class="secondary active" aria-current="page" onclick="trocarAbaProjetos('visualizacao')">Visualização</button>${modoProj}`;
  } else if(page === 'tarefas' && !emCadastroTarefa) {
    subnav.setAttribute('aria-label', 'Tarefas');
    const modoToggle = `<div class="tarefas-modo-toggle gestao-acao-direita" role="group" aria-label="Modo de exibição das tarefas"><button type="button" class="${taskViewMode==='lista'?'active':''}" onclick="definirModoTarefas('lista')"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>Lista</button><button type="button" class="${taskViewMode==='quadro'?'active':''}" onclick="definirModoTarefas('quadro')"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/></svg>Quadro</button></div>`;
    subnav.innerHTML = `<button type="button" class="secondary active" aria-current="page" onclick="trocarAbaTarefas('visualizacao')">Visualização</button>${modoToggle}`;
  } else {
    subnav.innerHTML = '';
  }
  if(documental) {
    cabecalho(page === 'novo-normativo' ? 'Novo normativo' : 'Normativos');
    if(page === 'novo-normativo') {
      document.getElementById('crumb').textContent = 'Normativos › Novo';
      document.getElementById('subtitle').textContent = 'Escolha a categoria e preencha as informações para concluir o cadastro.';
    }
    abrirDocumentos(page === 'novo-normativo' ? 'cadastro' : 'acompanhamento');
  }
  else if(historicoNormativos) {
    cabecalho('Normativos');
    document.getElementById('crumb').textContent = 'Normativos › Histórico de mudanças';
    content.innerHTML = painelHistoricoNormativos();
  }
  else if(reuniao) {
    cabecalho(page === 'minutas' ? 'Atas' : page === 'cadastro-reuniao' ? 'Reunião de unidade demandante' : 'Reuniões');
    if(page === 'cadastro-reuniao') document.getElementById('crumb').textContent = 'Reuniões › Unidade demandante';
    document.querySelectorAll('#farol-reunioes > .view').forEach(view => {
      const active = view.id === `view-${page === 'cadastro-reuniao' ? 'cadastro' : page}`;
      view.classList.toggle('active',active); view.setAttribute('aria-hidden',String(!active));
    });
  }
  else if(page === 'dashboard') {
    cabecalho('Dashboard');
    content.innerHTML = renderDashboardUnificado();
  }
  else if(page === 'auditorias') {
    cabecalho('Acompanhamento de Auditoria');
    content.innerHTML = painelAcompanhamentoAuditoria();
  }
  else if(page === 'inventario') {
    cabecalho('Inventário de Sistemas e Soluções de Software');
    content.innerHTML = painelInventarioSoftware();
  } else {
    renderAtividades();
    if(page === 'projetos' && projetoAbertoDetalhe) {
      document.getElementById('crumb').textContent = `Projetos › ${projetoAbertoDetalhe.nome}`;
    }
    if(page === 'projetos' && abaProjetos === 'cadastro') {
      content.innerHTML = renderFormularioProjetoInline();
    }
    if(page === 'tarefas' && abaTarefas === 'cadastro') {
      content.innerHTML = renderFormularioTarefaInline();
    }
    if(page === 'agenda') {
      const opcoesFiltro = [['todos','Todos'],['reunioes','Reuniões'],['projetos','Projetos'],['tarefas','Tarefas']];
      const filters=document.createElement('div'); filters.className='agenda-filtros-chips';
      filters.innerHTML=`<div class="agenda-chips-group" role="group" aria-label="Filtrar agenda">${opcoesFiltro.map(([value,label])=>`<button type="button" class="agenda-chip chip-${value} ${filtroAgenda===value?'active':''}" onclick="filtroAgenda=${argumentoJsHtml(value)};render()">${value!=='todos'?`<i class="legend-dot dot-${value}"></i>`:''}${label}</button>`).join('')}</div><select id="agenda-tipo" hidden aria-label="Exibir na agenda" onchange="filtroAgenda=this.value;render()">${opcoesFiltro.map(([value,label])=>`<option value="${value}" ${filtroAgenda===value?'selected':''}>${label}</option>`).join('')}</select>`;
      const slot = content.querySelector('#agenda-filtros-slot');
      if(slot) slot.replaceWith(filters);
      else content.querySelector('.calendar-card')?.prepend(filters);
    }
    if(page === 'responsaveis') {
      const corpo = abaResponsaveis === 'auditoria'
        ? painelAuditoria()
        : abaResponsaveis === 'servidores'
          ? painelServidoresTre()
          : people();
      content.innerHTML = `<div class="responsaveis-tabs"><button type="button" class="secondary ${abaResponsaveis==='responsaveis'?'active':''}" onclick="abaResponsaveis='responsaveis';render()">Responsáveis</button><button type="button" class="secondary ${abaResponsaveis==='servidores'?'active':''}" onclick="abaResponsaveis='servidores';carregarServidoresSistema().then(render)">Servidores e membros</button><button type="button" class="secondary ${abaResponsaveis==='auditoria'?'active':''}" onclick="abaResponsaveis='auditoria';carregarAuditoria().then(render)">Histórico de atividades</button></div>${corpo}`;
    }
  }
  document.getElementById('add').style.display = (['dashboard','agenda','normativos','novo-normativo','historico-normativos','projetos','tarefas','reunioes','cadastro-reuniao','minutas','auditorias','inventario'].includes(page) || (page === 'responsaveis' && abaResponsaveis !== 'responsaveis')) ? 'none' : '';
  document.getElementById('add').textContent = documental ? '+ Novo normativo' : gestao || page==='minutas' ? '+ Cadastrar reunião' : document.getElementById('add').textContent;
  document.getElementById('nav').innerHTML = NAV_SECTIONS.map(([grupo,ids])=>`<div class="nav-grupo">${grupo}</div>${ids.map(id=>{
    const label=MENU.find(item=>item[0]===id)?.[1]||id;
    const current = page===id || (id==='normativos' && (documental || historicoNormativos)) || (id==='reunioes' && gestao);
    return `<button type="button" ${current?'class="active" aria-current="page"':''} onclick="go(${argumentoJsHtml(id)})">${label}</button>`;
  }).join('')}`).join('');
  renderizarNotificacoes();
  if(typeof inicializarSeletoresToolbar === 'function') inicializarSeletoresToolbar();
};
function abrirHistoricoNormativos(registroId = '') {
  if (registroId && window._mudancasModuloEstado?.normativos) {
    window._mudancasModuloEstado.normativos.registroId = registroId;
    window._mudancasModuloEstado.normativos.abertoId = registroId;
    window._mudancasModuloEstado.normativos.pagina = 1;
  }
  go('historico-normativos');
  if (registroId && typeof abrirModalMudancasGrupo === 'function') {
    abrirModalMudancasGrupo('normativos', registroId);
  }
  if (typeof carregarMudancasModulo === 'function') {
    carregarMudancasModulo('normativos').then(() => {
      if (page === 'historico-normativos') render();
    });
  }
}
function painelHistoricoNormativos() {
  if (typeof renderPainelMudancasModulo !== 'function') return '';
  const docsAtuais = typeof dadosControle === 'function' ? dadosControle('documentos') : [];
  const ativos = docsAtuais.map(d => ({
    id: d.id,
    codigo: d.sei && typeof formatarNumeroSei === 'function' ? formatarNumeroSei(d.sei) : (d.sei || d.tipo || ''),
    nome: d.nome || 'Normativo'
  }));
  return renderPainelMudancasModulo('normativos', {
    titulo: 'Histórico de mudanças — Normativos',
    singular: 'normativo',
    plural: 'normativos',
    rotuloSelect: 'Normativo',
    acoes: ['Cadastro', 'Edição', 'Renovação', 'Exclusão'],
    registrosAtivos: ativos
  });
}
go = function(target,options={}) {
  frameDocumentos?.contentWindow?.fecharMenusAcoes?.();
  document.documentElement.classList.remove('iframe-modal-aberto');
  document.body.classList.remove('iframe-modal-aberto');
  const aliases={acompanhamento:'normativos',cadastro:'novo-normativo',sobre:'dashboard'};
  target=aliases[target] || target;
  page=[...MENU.map(([id])=>id),'cadastro-reuniao','novo-normativo','historico-normativos'].includes(target)?target:'dashboard';
  openProject=null;
  abaProjetos='visualizacao';
  abaTarefas='visualizacao';
  if(!options.semHistorico && location.hash!=='#'+page) history.pushState({page},'','#'+page);
  render();
};
newRecord = function(table,defaults={}) {
  if(!table && ['normativos','novo-normativo'].includes(page)) { go('novo-normativo'); return; }
  if(!table && ['reunioes','cadastro-reuniao','minutas'].includes(page)) { abrirEscolhaCadastroReuniao(); return; }
  if(!table && page === 'auditorias') { abrirCadastroAuditoria(); return; }
  novoRegistroAtividade(table,defaults);
};
calendarEvents = function(date) {
  const all=[...eventosAtividades(date).filter(event=>event.n!=='agenda'),...reunioes.filter(r=>r.data===date).map(r=>({n:'reunioes',id:r.id,title:r.pauta||'Reunião',at:`${r.horario||''} · ${r.frequencia}${r.cancelada||r.situacao==='Cancelada'?' · Cancelada':''}`,prio:'Média'}))];
  return filtroAgenda==='todos'?all:all.filter(event=>event.n===filtroAgenda);
};
viewCalendarRecord = function(table,id) { if(table==='reunioes') verResumoReuniao(id); else visualizarAtividade(table,id); };
function renderDashboard() { if(['dashboard','agenda'].includes(page)) render(); }
inicializarInterfaceCompartilhada(); inicializarSeletoresToolbar(); popularSetoresConvidados();
if(typeof carregarServidoresSistema === 'function') carregarServidoresSistema();
document.addEventListener('click',event=>{ if(!event.target.closest?.('.toolbar-select-personalizado')) fecharSeletoresToolbar(); });
window.addEventListener('popstate',()=>go(location.hash.slice(1),{semHistorico:true}));
window.addEventListener('hashchange',()=>go(location.hash.slice(1),{semHistorico:true}));
document.addEventListener('DOMContentLoaded',()=>{
  if(location.protocol==='file:' && !window.igovAI?.gerarDescricaoReuniao && !window.IGOV_CONFIG?.apiBaseUrl) {
    const button=document.getElementById('btn-gerar-descricao-ia');
    if(button){ button.disabled=true; button.title='Use Prosseguir para revisar manualmente.'; }
  }
});
window.addEventListener('storage',event=>{
  if(event.key===FarolStorage.key) refresh();
  if(['igov:reunioes','igov:minutas','igov:unidades-reuniao'].includes(event.key)) {carregarUnidades();carregarHistoricoMinutas();carregarReunioes();}
});
function usuarioEstaEditandoTela() {
  if (document.querySelector('dialog[open], [id$="modal-overlay"].open')) return true;
  if (page === 'novo-normativo' || page === 'cadastro-reuniao') return true;
  if (page === 'projetos' && abaProjetos === 'cadastro') return true;
  if (page === 'tarefas' && abaTarefas === 'cadastro') return true;
  if (page === 'auditorias' && typeof abaAuditoria !== 'undefined' && abaAuditoria === 'cadastro') return true;
  if (page === 'inventario' && typeof abaInventario !== 'undefined' && abaInventario === 'cadastro') return true;
  const ativo = document.activeElement;
  if (ativo && ativo.matches?.('input, textarea, select')) return true;
  return false;
}
window.addEventListener('normatic:cloud-synced', async event => {
  const escopos = event.detail || {};
  const editando = usuarioEstaEditandoTela();
  try {
    if (escopos.core) {
      if (typeof FarolStorage?.api === 'function') {
        const novosDados = await FarolStorage.api('getData');
        if (novosDados && typeof novosDados === 'object') DATA = novosDados;
      }
      if (!editando) {
        if (typeof carregarUnidades === 'function') carregarUnidades();
        if (typeof carregarHistoricoMinutas === 'function') carregarHistoricoMinutas();
        if (typeof carregarReunioes === 'function') carregarReunioes();
      }
      try {
        const docIframe = frameDocumentos?.contentDocument;
        const iframeModalAberto = Boolean(docIframe?.querySelector?.('[id$="modal-overlay"].open'));
        const iframeEditando = page === 'novo-normativo' || iframeModalAberto || Boolean(docIframe?.activeElement?.matches?.('input, textarea, select'));
        if (!iframeEditando && typeof frameDocumentos?.contentWindow?.carregar === 'function') {
          frameDocumentos.contentWindow.carregar();
        }
      } catch (_) {}
    }
    if (escopos.auditorias && typeof carregarAuditorias === 'function') await carregarAuditorias();
    if (escopos.inventario && typeof carregarInventarioSoftware === 'function') await carregarInventarioSoftware();
    if (escopos.servidores && typeof carregarServidoresSistema === 'function') await carregarServidoresSistema();
    if (escopos.mudancas && typeof carregarMudancasModulo === 'function') {
      await Promise.allSettled([
        carregarMudancasModulo('normativos'),
        carregarMudancasModulo('auditorias')
      ]);
    }
    if (!usuarioEstaEditandoTela()) render();
  } catch (_) {}
});
go(location.hash.slice(1),{semHistorico:true});
if (typeof navigator !== 'undefined' && !/jsdom/i.test(navigator.userAgent || '')) {
  const agendarPreloadNormativos = () => {
    const disparar = () => { if (!frameDocumentos) abrirDocumentos('acompanhamento'); };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(disparar, { timeout: 1200 });
    else setTimeout(disparar, 350);
  };
  if (window.NORMATIC_READY?.then) window.NORMATIC_READY.then(agendarPreloadNormativos).catch(() => {});
  else window.addEventListener('load', agendarPreloadNormativos, { once: true });
}
