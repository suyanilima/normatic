/* ===== INVENTÁRIO DE SISTEMAS E SOLUÇÕES DE SOFTWARE (TRE-AC) ===== */

const INVENTARIO_SW_STORAGE_KEY = 'normatic:inventario-software:v1';
const INVENTARIO_HIST_STORAGE_KEY = 'normatic:inventario-historico:v1';

const INVENTARIO_NATUREZA_PADRAO = 'Controle administrativo de software, sem valor contábil atribuído no inventário.';

const INVENTARIO_CATEGORIAS = ['Sistema', 'Aplicação', 'API', 'Serviço', 'Ferramenta'];
const INVENTARIO_ORIGENS = ['Desenvolvimento próprio', 'Contratado', 'Software livre'];
const INVENTARIO_SITUACOES = ['Em desenvolvimento', 'Homologação', 'Produção', 'Suspenso', 'Descontinuado'];
const INVENTARIO_HOSPEDAGENS = ['Infraestrutura própria', 'Nuvem', 'Híbrida', 'Outro'];
const INVENTARIO_CRITICIDADES = ['Baixa', 'Média', 'Alta', 'Crítica'];
const INVENTARIO_SUBSIDIOS = ['Completo', 'Em atualização', 'Pendente', 'Não aplicável'];

const INVENTARIO_ROTULOS_CAMPOS = {
  codigo: 'Código do ativo',
  nome: 'Nome',
  sigla: 'Sigla',
  descricao: 'Descrição e finalidade',
  categoria: 'Categoria',
  origem: 'Origem',
  dataImplantacao: 'Data de implantação',
  dataDescontinuacao: 'Data de descontinuação',
  situacao: 'Situação',
  unidadeUsuaria: 'Unidade usuária',
  unidadeResponsavel: 'Unidade responsável',
  gestorNegocio: 'Gestor de negócio',
  gestorTecnico: 'Gestor técnico',
  unidadeDesenvolvedora: 'Unidade desenvolvedora',
  gestaoContratual: 'Gestão contratual',
  atoProcesso: 'Ato ou processo SEI',
  alinhamentoEstrategico: 'Alinhamento estratégico',
  tecnologias: 'Tecnologias',
  hospedagem: 'Hospedagem',
  acesso: 'Acesso',
  codigoFonte: 'Código-fonte',
  integracoes: 'Integrações',
  documentacao: 'Documentação',
  versaoAtual: 'Versão atual',
  dataUltimaAtualizacao: 'Data da última atualização',
  sustentacao: 'Sustentação',
  dependencias: 'Dependências',
  criticidade: 'Criticidade',
  pendencias: 'Pendências',
  continuidade: 'Continuidade',
  naturezaRegistro: 'Natureza do registro',
  origemDireitos: 'Origem e direitos',
  documentosComprobatorios: 'Documentos comprobatórios',
  processoAdministrativo: 'Processo administrativo SEI',
  subsidioEvidenciacao: 'Subsídio à evidenciação',
  observacoesContabeis: 'Observações contábeis'
};

let inventarioSoftwareLista = [];
let inventarioHistoricoLista = [];
let inventarioCarregado = false;
let inventarioUsuarioAtual = '';

let abaInventario = 'visualizacao';
let inventarioEditandoId = null;
let inventarioFichaAtualId = null;

let filtroInvBusca = '';
let filtroInvSituacao = '';
let filtroInvCategoria = '';
let filtroInvOrigem = '';
let filtroInvUnidade = '';
let paginaInventario = 1;
let inventarioViewMode = 'lista';
const INVENTARIO_POR_PAGINA = 10;

function definirModoInventario(modo) {
  inventarioViewMode = modo === 'quadro' ? 'quadro' : 'lista';
  render();
}

async function mudarSituacaoInventarioKanban(id, novaSituacao) {
  const podeEditar = !window.NormaticCloud?.enabled || ['admin', 'editor'].includes(window.NormaticCloud?.role);
  if (!podeEditar) return;
  const idx = inventarioSoftwareLista.findIndex(s => s.id === id);
  if (idx < 0 || inventarioSoftwareLista[idx].situacao === novaSituacao) return;

  const anterior = { ...inventarioSoftwareLista[idx] };
  const atualizado = normalizarSoftwareInventario({
    ...anterior,
    situacao: novaSituacao,
    dataUltimaAtualizacao: typeof todayStr === 'function' ? todayStr() : new Date().toISOString().slice(0, 10)
  }, idx);

  const entradaHistorico = normalizarHistoricoInventario({
    id: gerarIdInventario('invh'),
    softwareId: atualizado.id,
    softwareCodigo: atualizado.codigo,
    softwareNome: atualizado.sigla ? `${atualizado.nome} (${atualizado.sigla})` : atualizado.nome,
    acao: 'Edição',
    informacaoAlterada: 'Situação',
    descricao: `Situação: ${anterior.situacao} → ${novaSituacao}`,
    responsavel: await obterEmailUsuarioInventario(),
    referencia: atualizado.atoProcesso || atualizado.processoAdministrativo || '',
    data: new Date().toISOString()
  });

  const swAntes = inventarioSoftwareLista.map(s => ({ ...s }));
  const histAntes = inventarioHistoricoLista.map(h => ({ ...h }));
  inventarioSoftwareLista[idx] = atualizado;
  inventarioHistoricoLista.unshift(entradaHistorico);
  persistirInventarioLocal();
  render();

  try {
    if (window.NormaticCloud?.enabled && window.NormaticCloud.ready && typeof window.NormaticCloud.upsertInventarioSoftware === 'function') {
      await window.NormaticCloud.upsertInventarioSoftware(atualizado, entradaHistorico);
    }
    toast(`Situação alterada para "${novaSituacao}".`, 'valido');
  } catch (error) {
    inventarioSoftwareLista = swAntes;
    inventarioHistoricoLista = histAntes;
    persistirInventarioLocal();
    render();
    toast(escapeHtml(error?.message || 'Não foi possível alterar a situação do software.'), 'vencido');
  }
}

function renderKanbanInventario(lista, podeEditar) {
  const colunas = [
    { id: 'dev', titulo: 'Em desenvolvimento', classe: 'col-pendente', statusDestino: 'Em desenvolvimento', match: s => s === 'Em desenvolvimento' },
    { id: 'homol', titulo: 'Homologação', classe: 'col-andamento', statusDestino: 'Homologação', match: s => s === 'Homologação' },
    { id: 'prod', titulo: 'Produção', classe: 'col-concluida', statusDestino: 'Produção', match: s => s === 'Produção' },
    { id: 'inativo', titulo: 'Suspenso / Descontinuado', classe: 'col-neutra', statusDestino: 'Suspenso', match: s => s === 'Suspenso' || s === 'Descontinuado' }
  ];
  return `<div class="tarefas-kanban-grid cols-4" data-kanban-modulo="inventario">${colunas.map(col => {
    const itens = lista.filter(item => col.match(item.situacao));
    return `
      <section class="tarefas-kanban-col ${col.classe}" ${podeEditar ? `ondragover="kanbanDragOver(event)" ondragleave="kanbanDragLeave(event)" ondrop="kanbanDrop(event,'inventario',${argumentoJsHtml(col.statusDestino)})"` : ''}>
        <header class="tarefas-kanban-head">
          <h4>${col.titulo}</h4>
          <span class="tarefas-kanban-qtd">${itens.length}</span>
        </header>
        <div class="tarefas-kanban-body">
          ${itens.length ? itens.map(item => {
            const sit = item.situacao;
            const crit = item.criticidade || '';
            const critClasse = crit === 'Crítica' ? 'prio-urgente' : crit === 'Alta' ? 'prio-alta' : crit === 'Média' ? 'prio-media' : 'prio-baixa';
            const botoesAcao = !podeEditar
              ? `<button type="button" class="tarefas-kbtn kbtn-neutro kbtn-full" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">Ver ficha</button>`
              : sit === 'Em desenvolvimento'
                ? `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">Ver ficha</button><button type="button" class="tarefas-kbtn kbtn-andamento" onclick="mudarSituacaoInventarioKanban(${argumentoJsHtml(item.id)},'Homologação')">Homologar</button>`
                : sit === 'Homologação'
                  ? `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">Ver ficha</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="mudarSituacaoInventarioKanban(${argumentoJsHtml(item.id)},'Produção')">Produção</button>`
                  : sit === 'Produção'
                    ? `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">Ver ficha</button><button type="button" class="tarefas-kbtn kbtn-critico" onclick="mudarSituacaoInventarioKanban(${argumentoJsHtml(item.id)},'Suspenso')">Suspender</button>`
                    : `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">Ver ficha</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="mudarSituacaoInventarioKanban(${argumentoJsHtml(item.id)},'Produção')">Reativar</button>`;
            return `
              <article class="tarefas-kanban-card ${sit === 'Produção' ? 'is-done' : ''}" ${podeEditar ? `draggable="true" ondragstart="kanbanDragStart(event,'inventario',${argumentoJsHtml(item.id)})" ondragend="kanbanDragEnd(event)"` : ''}>
                <div class="tarefas-kanban-card-top">
                  <strong onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})" style="cursor:pointer" title="Ver ficha completa">${escapeHtml(item.codigo ? `${item.codigo} · ${item.nome}` : item.nome)}${item.sigla ? ` (${escapeHtml(item.sigla)})` : ''}</strong>
                  ${podeEditar ? `<button type="button" class="tarefas-kanban-edit-btn" onclick="editarSoftwareInventario(${argumentoJsHtml(item.id)})" title="Editar software" aria-label="Editar software">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                  </button>` : ''}
                </div>
                <div class="tarefas-kanban-card-sub">${escapeHtml(item.categoria)} · ${escapeHtml(item.origem)}${sit === 'Descontinuado' ? ' · Descontinuado' : ''}</div>
                <div class="tarefas-kanban-card-info">
                  <span class="tarefas-kanban-prio ${critClasse}">${escapeHtml(crit ? `Criticidade ${crit}` : (item.unidadeResponsavel || 'Sem unidade'))}</span>
                  <span class="tarefas-kanban-prazo">${escapeHtml(crit ? (item.unidadeResponsavel || 'Sem unidade') : '')}</span>
                </div>
                <div class="tarefas-kanban-card-actions">${botoesAcao}</div>
              </article>
            `;
          }).join('') : '<div class="tarefas-kanban-vazio">Nenhum software nesta etapa.</div>'}
        </div>
      </section>
    `;
  }).join('')}</div>`;
}

let filtroInvHistBusca = '';
let filtroInvHistSoftware = '';
let filtroInvHistAcao = '';
let inventarioHistAbertoId = null;
let paginaInvHistorico = 1;
const INVENTARIO_HIST_POR_PAGINA = 10;

function normalizarSoftwareInventario(item, idx = 0) {
  const s = (v, max = 300) => String(v ?? '').trim().slice(0, max);
  const idBruto = String(item?.id || '').trim();
  const id = /^[A-Za-z0-9][A-Za-z0-9:_ .-]{0,99}$/.test(idBruto)
    ? idBruto
    : `sw-${Date.now()}-${idx}`;
  return {
    id,
    codigo: s(item?.codigo, 40).toUpperCase(),
    nome: s(item?.nome, 160),
    sigla: s(item?.sigla, 40).toUpperCase(),
    descricao: s(item?.descricao, 2000),
    categoria: INVENTARIO_CATEGORIAS.includes(item?.categoria) ? item.categoria : (s(item?.categoria, 40) || 'Sistema'),
    origem: INVENTARIO_ORIGENS.includes(item?.origem) ? item.origem : (s(item?.origem, 40) || 'Desenvolvimento próprio'),
    dataImplantacao: /^\d{4}-\d{2}-\d{2}$/.test(String(item?.dataImplantacao || '')) ? String(item.dataImplantacao) : '',
    dataDescontinuacao: /^\d{4}-\d{2}-\d{2}$/.test(String(item?.dataDescontinuacao || '')) ? String(item.dataDescontinuacao) : '',
    situacao: INVENTARIO_SITUACOES.includes(item?.situacao) ? item.situacao : (s(item?.situacao, 40) || 'Em desenvolvimento'),
    unidadeUsuaria: s(item?.unidadeUsuaria, 80),
    unidadeResponsavel: s(item?.unidadeResponsavel, 80),
    gestorNegocio: s(item?.gestorNegocio, 120),
    gestorTecnico: s(item?.gestorTecnico, 120),
    unidadeDesenvolvedora: s(item?.unidadeDesenvolvedora, 120),
    gestaoContratual: s(item?.gestaoContratual, 400),
    atoProcesso: s(item?.atoProcesso, 160),
    alinhamentoEstrategico: s(item?.alinhamentoEstrategico, 400),
    tecnologias: s(item?.tecnologias, 600),
    hospedagem: s(item?.hospedagem, 80),
    acesso: s(item?.acesso, 400),
    codigoFonte: s(item?.codigoFonte, 400),
    integracoes: s(item?.integracoes, 800),
    documentacao: s(item?.documentacao, 800),
    versaoAtual: s(item?.versaoAtual, 60),
    dataUltimaAtualizacao: /^\d{4}-\d{2}-\d{2}$/.test(String(item?.dataUltimaAtualizacao || '')) ? String(item.dataUltimaAtualizacao) : '',
    sustentacao: s(item?.sustentacao, 400),
    dependencias: s(item?.dependencias, 800),
    criticidade: s(item?.criticidade, 40),
    pendencias: s(item?.pendencias, 1000),
    continuidade: s(item?.continuidade, 600),
    naturezaRegistro: s(item?.naturezaRegistro, 400) || INVENTARIO_NATUREZA_PADRAO,
    origemDireitos: s(item?.origemDireitos, 600),
    documentosComprobatorios: s(item?.documentosComprobatorios, 600),
    processoAdministrativo: s(item?.processoAdministrativo, 200),
    subsidioEvidenciacao: s(item?.subsidioEvidenciacao, 60),
    observacoesContabeis: s(item?.observacoesContabeis, 1000)
  };
}

function normalizarHistoricoInventario(item, idx = 0) {
  const acaoRaw = String(item?.acao || 'Edição').trim();
  const acao = ['Cadastro', 'Edição', 'Exclusão'].includes(acaoRaw) ? acaoRaw : 'Edição';
  return {
    id: String(item?.id || `invh-${Date.now()}-${idx}`).slice(0, 100),
    softwareId: String(item?.softwareId || item?.software_id || '').slice(0, 100),
    softwareCodigo: String(item?.softwareCodigo || item?.software_codigo || '').slice(0, 50),
    softwareNome: String(item?.softwareNome || item?.software_nome || '').slice(0, 200),
    acao,
    informacaoAlterada: String(item?.informacaoAlterada || item?.informacao_alterada || '').slice(0, 1000),
    descricao: String(item?.descricao || '').slice(0, 4000),
    responsavel: String(item?.responsavel || 'Usuário').slice(0, 160),
    referencia: String(item?.referencia || '').slice(0, 200),
    data: String(item?.data || item?.occurred_at || new Date().toISOString())
  };
}

function carregarInventarioLocal() {
  try {
    const rawSw = localStorage.getItem(INVENTARIO_SW_STORAGE_KEY);
    inventarioSoftwareLista = rawSw ? JSON.parse(rawSw).map(normalizarSoftwareInventario).filter(i => i.nome) : [];
  } catch (_) {
    inventarioSoftwareLista = [];
  }
  try {
    const rawHist = localStorage.getItem(INVENTARIO_HIST_STORAGE_KEY);
    inventarioHistoricoLista = rawHist ? JSON.parse(rawHist).map(normalizarHistoricoInventario) : [];
  } catch (_) {
    inventarioHistoricoLista = [];
  }
}

function persistirInventarioLocal() {
  try {
    localStorage.setItem(INVENTARIO_SW_STORAGE_KEY, JSON.stringify(inventarioSoftwareLista));
    localStorage.setItem(INVENTARIO_HIST_STORAGE_KEY, JSON.stringify(inventarioHistoricoLista));
  } catch (_) {}
}

async function obterEmailUsuarioInventario() {
  if (inventarioUsuarioAtual) return inventarioUsuarioAtual;
  try {
    if (window.NormaticCloud?.enabled && typeof window.NormaticCloud.database === 'function') {
      const { data } = await window.NormaticCloud.database().auth.getSession();
      const email = data?.session?.user?.email || '';
      if (email) {
        inventarioUsuarioAtual = email;
        return email;
      }
    }
  } catch (_) {}
  return 'Usuário local';
}

async function carregarInventarioSoftware() {
  if (!inventarioCarregado) {
    carregarInventarioLocal();
    inventarioCarregado = true;
  }
  obterEmailUsuarioInventario();
  if (window.NormaticCloud?.enabled && window.NormaticCloud.ready) {
    try {
      const [remotoSw, remotoHist] = await Promise.all([
        typeof window.NormaticCloud.readInventarioSoftware === 'function' ? window.NormaticCloud.readInventarioSoftware() : null,
        typeof window.NormaticCloud.readInventarioHistorico === 'function' ? window.NormaticCloud.readInventarioHistorico(500) : null
      ]);
      if (Array.isArray(remotoSw)) {
        inventarioSoftwareLista = remotoSw.map(normalizarSoftwareInventario).filter(i => i.nome);
      }
      if (Array.isArray(remotoHist)) {
        inventarioHistoricoLista = remotoHist.map(normalizarHistoricoInventario);
      }
      if (Array.isArray(remotoSw) || Array.isArray(remotoHist)) {
        persistirInventarioLocal();
      }
    } catch (_) {
      /* Mantém dados locais se a nuvem não responder. */
    }
  }
  return inventarioSoftwareLista;
}

function sugerirProximoCodigoSoftware() {
  let maior = 0;
  const todosCodigos = [
    ...inventarioSoftwareLista.map(s => s.codigo),
    ...inventarioHistoricoLista.map(h => h.softwareCodigo)
  ];
  todosCodigos.forEach(cod => {
    const m = String(cod || '').match(/^SW-(\d+)$/i);
    if (m) maior = Math.max(maior, Number(m[1]) || 0);
  });
  return `SW-${String(maior + 1).padStart(3, '0')}`;
}

function formatarDataInventario(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '—';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
}

function classeSituacaoSoftware(situacao) {
  const s = String(situacao || '').toLocaleLowerCase('pt-BR');
  if (s.includes('produ')) return 'status-verde';
  if (s.includes('homologa') || s.includes('desenvolv')) return 'status-azul';
  if (s.includes('suspens')) return 'status-ambar';
  if (s.includes('descontinu')) return 'status-vermelho';
  return 'status-neutro';
}

function classeAcaoInvHistorico(acao) {
  if (acao === 'Cadastro') return 'status-verde';
  if (acao === 'Edição') return 'status-ambar';
  if (acao === 'Exclusão') return 'status-vermelho';
  return 'status-neutro';
}

function trocarAbaInventario(aba) {
  if (aba === 'cadastro') {
    abaInventario = 'cadastro';
  } else if (aba === 'historico') {
    abaInventario = 'historico';
  } else {
    abaInventario = 'visualizacao';
    inventarioEditandoId = null;
  }
  render();
}

function abrirCadastroNovoSoftware() {
  inventarioEditandoId = null;
  abaInventario = 'cadastro';
  render();
}

function editarSoftwareInventario(id) {
  const item = inventarioSoftwareLista.find(s => s.id === id);
  if (!item) return;
  fecharFichaSoftwareInventario();
  inventarioEditandoId = item.id;
  abaInventario = 'cadastro';
  render();
}

function abrirHistoricoDoSoftware(id) {
  fecharFichaSoftwareInventario();
  filtroInvHistSoftware = id || '';
  inventarioHistAbertoId = id || null;
  filtroInvHistAcao = '';
  filtroInvHistBusca = '';
  paginaInvHistorico = 1;
  abaInventario = 'historico';
  render();
  if (id && typeof abrirModalHistoricoSoftware === 'function') {
    abrirModalHistoricoSoftware(id);
  }
}

function abrirModalHistoricoSoftware(softwareId) {
  const grupo = window._inventarioHistGruposCache?.get(softwareId);
  if (!grupo || typeof abrirModalDetalheLista !== 'function') return;
  const fmtDataHora = (iso) => (typeof formatarDataHistorico === 'function' ? formatarDataHistorico(iso) : iso);
  const qtd = grupo.eventos.length;
  const titulo = grupo.codigo ? `${grupo.codigo} · ${grupo.nome}` : grupo.nome;
  const subtitulo = `${qtd} ${qtd === 1 ? 'movimentação registrada' : 'movimentações registradas'}${grupo.excluido ? ' · Software excluído' : ''}`;
  const corpoHtml = typeof renderTimelineEventosModal === 'function'
    ? renderTimelineEventosModal(grupo.eventos, classeAcaoInvHistorico, fmtDataHora)
    : '';
  abrirModalDetalheLista({ titulo, subtitulo, corpoHtml });
}

function alternarGrupoHistoricoInventario(softwareId) {
  abrirModalHistoricoSoftware(softwareId);
}

function atualizarBuscaInventario(valor) {
  const input = document.getElementById('inv-busca');
  const caret = input?.selectionStart;
  filtroInvBusca = valor;
  paginaInventario = 1;
  render();
  const novo = document.getElementById('inv-busca');
  novo?.focus();
  if (caret != null) novo?.setSelectionRange?.(caret, caret);
}

function limparFiltrosInventario() {
  filtroInvBusca = '';
  filtroInvSituacao = '';
  filtroInvCategoria = '';
  filtroInvOrigem = '';
  filtroInvUnidade = '';
  paginaInventario = 1;
  render();
}

function irPaginaInventario(pagina) {
  paginaInventario = Math.max(1, Number(pagina) || 1);
  render();
}

function atualizarBuscaInvHistorico(valor) {
  const input = document.getElementById('inv-hist-busca');
  const caret = input?.selectionStart;
  filtroInvHistBusca = valor;
  paginaInvHistorico = 1;
  render();
  const novo = document.getElementById('inv-hist-busca');
  novo?.focus();
  if (caret != null) novo?.setSelectionRange?.(caret, caret);
}

function limparFiltrosInvHistorico() {
  filtroInvHistBusca = '';
  filtroInvHistSoftware = '';
  filtroInvHistAcao = '';
  inventarioHistAbertoId = null;
  paginaInvHistorico = 1;
  render();
}

function irPaginaInvHistorico(pagina) {
  paginaInvHistorico = Math.max(1, Number(pagina) || 1);
  render();
}

function detectarAlteracoesSoftware(anterior, novo) {
  const camposAlterados = [];
  const linhasDetalhes = [];
  const formatarVal = (campo, valor) => {
    if (!valor) return '(vazio)';
    if (['dataImplantacao', 'dataDescontinuacao', 'dataUltimaAtualizacao'].includes(campo)) {
      return formatarDataInventario(valor);
    }
    return valor.length > 90 ? `${valor.slice(0, 87)}...` : valor;
  };
  Object.entries(INVENTARIO_ROTULOS_CAMPOS).forEach(([chave, rotulo]) => {
    const vAnt = String(anterior?.[chave] || '').trim();
    const vNovo = String(novo?.[chave] || '').trim();
    if (vAnt !== vNovo) {
      camposAlterados.push(rotulo);
      linhasDetalhes.push(`${rotulo}: ${formatarVal(chave, vAnt)} → ${formatarVal(chave, vNovo)}`);
    }
  });
  return { camposAlterados, linhasDetalhes };
}

function gerarIdInventario(prefixo) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefixo}-${crypto.randomUUID()}`;
  }
  return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function salvarFormularioInventario(event) {
  event?.preventDefault?.();
  const ler = (id) => String(document.getElementById(id)?.value || '').trim();

  const nome = ler('inv-nome');
  if (!nome) {
    toast('Informe o nome oficial da solução de software.', 'alerta');
    document.getElementById('inv-nome')?.focus();
    return;
  }

  const codigo = (ler('inv-codigo') || sugerirProximoCodigoSoftware()).toUpperCase();
  const anterior = inventarioEditandoId
    ? inventarioSoftwareLista.find(s => s.id === inventarioEditandoId) || null
    : null;

  const registro = normalizarSoftwareInventario({
    id: anterior?.id || gerarIdInventario('sw'),
    codigo,
    nome,
    sigla: ler('inv-sigla'),
    descricao: ler('inv-descricao'),
    categoria: ler('inv-categoria') || 'Sistema',
    origem: ler('inv-origem') || 'Desenvolvimento próprio',
    dataImplantacao: ler('inv-data-implantacao'),
    dataDescontinuacao: ler('inv-data-descontinuacao'),
    situacao: ler('inv-situacao') || 'Em desenvolvimento',
    unidadeUsuaria: ler('inv-unidade-usuaria'),
    unidadeResponsavel: ler('inv-unidade-responsavel'),
    gestorNegocio: ler('inv-gestor-negocio'),
    gestorTecnico: ler('inv-gestor-tecnico'),
    unidadeDesenvolvedora: ler('inv-unidade-desenvolvedora'),
    gestaoContratual: ler('inv-gestao-contratual'),
    atoProcesso: ler('inv-ato-processo'),
    alinhamentoEstrategico: ler('inv-alinhamento-estrategico'),
    tecnologias: ler('inv-tecnologias'),
    hospedagem: ler('inv-hospedagem'),
    acesso: ler('inv-acesso'),
    codigoFonte: ler('inv-codigo-fonte'),
    integracoes: ler('inv-integracoes'),
    documentacao: ler('inv-documentacao'),
    versaoAtual: ler('inv-versao-atual'),
    dataUltimaAtualizacao: ler('inv-data-ultima-atualizacao'),
    sustentacao: ler('inv-sustentacao'),
    dependencias: ler('inv-dependencias'),
    criticidade: ler('inv-criticidade'),
    pendencias: ler('inv-pendencias'),
    continuidade: ler('inv-continuidade'),
    naturezaRegistro: ler('inv-natureza-registro') || INVENTARIO_NATUREZA_PADRAO,
    origemDireitos: ler('inv-origem-direitos'),
    documentosComprobatorios: ler('inv-documentos-comprobatorios'),
    processoAdministrativo: ler('inv-processo-administrativo'),
    subsidioEvidenciacao: ler('inv-subsidio-evidenciacao'),
    observacoesContabeis: ler('inv-observacoes-contabeis')
  });

  const referenciaAlt = ler('inv-hist-referencia') || registro.atoProcesso || registro.processoAdministrativo || '';
  const obsAlt = ler('inv-hist-observacao');
  const responsavel = await obterEmailUsuarioInventario();

  let entradaHistorico = null;
  if (!anterior) {
    const detalhesIniciais = [
      `Situação inicial: ${registro.situacao}`,
      `Categoria: ${registro.categoria} (${registro.origem})`,
      registro.unidadeResponsavel ? `Unidade responsável: ${registro.unidadeResponsavel}` : '',
      obsAlt ? `Observação: ${obsAlt}` : ''
    ].filter(Boolean).join(' · ');

    entradaHistorico = normalizarHistoricoInventario({
      id: gerarIdInventario('invh'),
      softwareId: registro.id,
      softwareCodigo: registro.codigo,
      softwareNome: registro.sigla ? `${registro.nome} (${registro.sigla})` : registro.nome,
      acao: 'Cadastro',
      informacaoAlterada: 'Cadastro inicial da ficha',
      descricao: detalhesIniciais,
      responsavel,
      referencia: referenciaAlt,
      data: new Date().toISOString()
    });
  } else {
    const { camposAlterados, linhasDetalhes } = detectarAlteracoesSoftware(anterior, registro);
    const descricaoFinal = [
      obsAlt ? `Motivo: ${obsAlt}` : '',
      ...linhasDetalhes
    ].filter(Boolean).join('\n') || 'Registro revisado sem alteração de campos.';

    entradaHistorico = normalizarHistoricoInventario({
      id: gerarIdInventario('invh'),
      softwareId: registro.id,
      softwareCodigo: registro.codigo,
      softwareNome: registro.sigla ? `${registro.nome} (${registro.sigla})` : registro.nome,
      acao: 'Edição',
      informacaoAlterada: camposAlterados.length ? camposAlterados.join(', ') : 'Revisão cadastral',
      descricao: descricaoFinal,
      responsavel,
      referencia: referenciaAlt,
      data: new Date().toISOString()
    });
  }

  const swAntes = inventarioSoftwareLista.map(s => ({ ...s }));
  const histAntes = inventarioHistoricoLista.map(h => ({ ...h }));

  const idx = inventarioSoftwareLista.findIndex(s => s.id === registro.id);
  if (idx >= 0) inventarioSoftwareLista[idx] = registro;
  else inventarioSoftwareLista.push(registro);
  inventarioSoftwareLista.sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'));

  inventarioHistoricoLista.unshift(entradaHistorico);
  persistirInventarioLocal();

  const btn = document.getElementById('btn-salvar-inventario');
  if (btn) btn.disabled = true;
  try {
    if (window.NormaticCloud?.enabled && window.NormaticCloud.ready && typeof window.NormaticCloud.upsertInventarioSoftware === 'function') {
      await window.NormaticCloud.upsertInventarioSoftware(registro, entradaHistorico);
    }
    inventarioEditandoId = null;
    abaInventario = 'visualizacao';
    render();
    toast(anterior ? 'Software atualizado e mudança registrada no histórico.' : 'Software cadastrado no inventário com sucesso.', 'valido');
  } catch (error) {
    inventarioSoftwareLista = swAntes;
    inventarioHistoricoLista = histAntes;
    persistirInventarioLocal();
    toast(escapeHtml(error?.message || 'Não foi possível salvar no inventário de software.'), 'vencido');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function excluirSoftwareInventario(id) {
  const item = inventarioSoftwareLista.find(s => s.id === id);
  if (!item) return;
  const rotulo = item.sigla ? `${item.codigo} — ${item.nome} (${item.sigla})` : `${item.codigo} — ${item.nome}`;
  const confirmado = await pedirConfirmacaoExclusao({
    titulo: 'Excluir software do inventário?',
    mensagem: `Tem certeza que deseja excluir "${rotulo}"? A exclusão ficará registrada permanentemente no Histórico de mudanças.`,
    textoBotao: 'Excluir'
  });
  if (!confirmado) return;

  const responsavel = await obterEmailUsuarioInventario();
  const entradaHistorico = normalizarHistoricoInventario({
    id: gerarIdInventario('invh'),
    softwareId: item.id,
    softwareCodigo: item.codigo,
    softwareNome: item.sigla ? `${item.nome} (${item.sigla})` : item.nome,
    acao: 'Exclusão',
    informacaoAlterada: 'Exclusão da ficha cadastral',
    descricao: `Solução removida do inventário (última situação: ${item.situacao}${item.unidadeResponsavel ? ` · unidade: ${item.unidadeResponsavel}` : ''}).`,
    responsavel,
    referencia: item.processoAdministrativo || item.atoProcesso || '',
    data: new Date().toISOString()
  });

  const swAntes = inventarioSoftwareLista.map(s => ({ ...s }));
  const histAntes = inventarioHistoricoLista.map(h => ({ ...h }));

  inventarioSoftwareLista = inventarioSoftwareLista.filter(s => s.id !== id);
  inventarioHistoricoLista.unshift(entradaHistorico);
  persistirInventarioLocal();
  fecharFichaSoftwareInventario();
  render();

  try {
    if (window.NormaticCloud?.enabled && window.NormaticCloud.ready && typeof window.NormaticCloud.deleteInventarioSoftware === 'function') {
      await window.NormaticCloud.deleteInventarioSoftware(id, entradaHistorico);
    }
    toast('Software excluído e ação registrada no histórico.', 'valido');
  } catch (error) {
    inventarioSoftwareLista = swAntes;
    inventarioHistoricoLista = histAntes;
    persistirInventarioLocal();
    render();
    toast(escapeHtml(error?.message || 'Não foi possível excluir o software.'), 'vencido');
  }
}

function abrirFichaSoftwareInventario(id) {
  const item = inventarioSoftwareLista.find(s => s.id === id);
  if (!item) return;
  inventarioFichaAtualId = item.id;

  const titulo = document.getElementById('inventario-ficha-titulo');
  const sub = document.getElementById('inventario-ficha-subtitulo');
  const corpo = document.getElementById('inventario-ficha-corpo');
  const btnEditar = document.getElementById('btn-inv-ficha-editar');
  const podeEditar = !window.NormaticCloud?.enabled || ['admin', 'editor'].includes(window.NormaticCloud?.role);

  if (titulo) titulo.textContent = item.sigla ? `${item.nome} (${item.sigla})` : item.nome;
  if (sub) {
    sub.innerHTML = `<span class="inventario-codigo-pill">${escapeHtml(item.codigo || 'Sem código')}</span><span>${escapeHtml(item.categoria)} · ${escapeHtml(item.origem)}</span><span class="dash-status-pill ${classeSituacaoSoftware(item.situacao)}">${escapeHtml(item.situacao)}</span>`;
  }
  if (btnEditar) btnEditar.hidden = !podeEditar;

  const campo = (rotulo, valor, full = false) => {
    const texto = String(valor ?? '').trim();
    const vazio = !texto || texto === '—' || /^n[aã]o informad[oa]s?$/i.test(texto);
    return `
      <div class="inventario-ficha-item ${full ? 'full' : ''}">
        <span>${escapeHtml(rotulo)}</span>
        <p class="${vazio ? 'valor-vazio' : ''}">${escapeHtml(vazio ? 'Não informado' : texto)}</p>
      </div>
    `;
  };
  const setorRotulo = (sigla) => sigla
    ? (typeof formatarRotuloSetor === 'function' ? formatarRotuloSetor(sigla) : sigla)
    : 'Não informada';

  if (corpo) {
    corpo.innerHTML = `
      <section class="inventario-ficha-bloco">
        <h4>A. Identificação e classificação</h4>
        <div class="inventario-ficha-grid">
          ${campo('Código do ativo', item.codigo)}
          ${campo('Situação', item.situacao)}
          ${campo('Categoria', item.categoria)}
          ${campo('Origem', item.origem)}
          ${campo('Data de implantação', formatarDataInventario(item.dataImplantacao))}
          ${campo('Data de descontinuação', formatarDataInventario(item.dataDescontinuacao))}
          ${campo('Unidade usuária', setorRotulo(item.unidadeUsuaria))}
          ${campo('Unidade responsável', setorRotulo(item.unidadeResponsavel))}
          ${campo('Descrição e finalidade', item.descricao, true)}
        </div>
      </section>
      <section class="inventario-ficha-bloco">
        <h4>B. Responsabilidade e governança</h4>
        <div class="inventario-ficha-grid">
          ${campo('Gestor de negócio', item.gestorNegocio)}
          ${campo('Gestor técnico (STI)', item.gestorTecnico)}
          ${campo('Unidade desenvolvedora', setorRotulo(item.unidadeDesenvolvedora))}
          ${campo('Ato ou processo SEI', item.atoProcesso)}
          ${campo('Gestão contratual', item.gestaoContratual, true)}
          ${campo('Alinhamento estratégico (PDTI)', item.alinhamentoEstrategico, true)}
        </div>
      </section>
      <section class="inventario-ficha-bloco">
        <h4>C. Informações técnicas</h4>
        <div class="inventario-ficha-grid">
          ${campo('Hospedagem', item.hospedagem)}
          ${campo('Acesso (URL e autenticação)', item.acesso)}
          ${campo('Tecnologias', item.tecnologias, true)}
          ${campo('Código-fonte e guarda', item.codigoFonte, true)}
          ${campo('Integrações', item.integracoes, true)}
          ${campo('Documentação', item.documentacao, true)}
        </div>
      </section>
      <section class="inventario-ficha-bloco">
        <h4>D. Ciclo de vida e manutenção</h4>
        <div class="inventario-ficha-grid">
          ${campo('Versão atual', item.versaoAtual)}
          ${campo('Última atualização relevante', formatarDataInventario(item.dataUltimaAtualizacao))}
          ${campo('Criticidade institucional', item.criticidade)}
          ${campo('Sustentação', item.sustentacao)}
          ${campo('Dependências', item.dependencias, true)}
          ${campo('Pendências, limitações e riscos', item.pendencias, true)}
          ${campo('Continuidade', item.continuidade, true)}
        </div>
      </section>
      <section class="inventario-ficha-bloco">
        <h4>E. Controle administrativo e contábil</h4>
        <div class="inventario-ficha-grid">
          ${campo('Natureza do registro', item.naturezaRegistro, true)}
          ${campo('Processo administrativo SEI', item.processoAdministrativo)}
          ${campo('Subsídio à evidenciação', item.subsidioEvidenciacao)}
          ${campo('Origem e direitos (titularidade)', item.origemDireitos, true)}
          ${campo('Documentos comprobatórios', item.documentosComprobatorios, true)}
          ${campo('Observações contábeis', item.observacoesContabeis, true)}
        </div>
      </section>
    `;
  }
  abrirModalElemento('inventario-ficha-modal-overlay');
}

function fecharFichaSoftwareInventario() {
  fecharModalElemento('inventario-ficha-modal-overlay');
  inventarioFichaAtualId = null;
}

function opcoesSetorInventario(selecionado, placeholder) {
  if (typeof construirOptionsSetoresAgrupados === 'function') {
    return construirOptionsSetoresAgrupados(selecionado || '', { placeholder });
  }
  return `<option value="">${escapeHtml(placeholder)}</option>${selecionado ? `<option value="${escapeHtml(selecionado)}" selected>${escapeHtml(selecionado)}</option>` : ''}`;
}

function inicializarCamposFormularioInventario() {
  if (typeof configurarBuscaServidor === 'function') {
    configurarBuscaServidor('inv-gestor-negocio');
    configurarBuscaServidor('inv-gestor-tecnico');
  }
}

function renderAbaVisualizacaoInventario() {
  const podeEditar = !window.NormaticCloud?.enabled || ['admin', 'editor'].includes(window.NormaticCloud?.role);
  const unidadesDisp = [...new Set(inventarioSoftwareLista.map(s => s.unidadeResponsavel).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const termo = textoControle(filtroInvBusca).trim();

  const filtrados = inventarioSoftwareLista.filter(item => {
    if (filtroInvSituacao && item.situacao !== filtroInvSituacao) return false;
    if (filtroInvCategoria && item.categoria !== filtroInvCategoria) return false;
    if (filtroInvOrigem && item.origem !== filtroInvOrigem) return false;
    if (filtroInvUnidade && item.unidadeResponsavel !== filtroInvUnidade) return false;
    if (termo) {
      const alvo = textoControle([
        item.codigo, item.nome, item.sigla, item.descricao, item.categoria, item.origem,
        item.unidadeResponsavel, item.unidadeUsuaria, item.gestorNegocio, item.gestorTecnico,
        item.tecnologias, item.atoProcesso, item.processoAdministrativo
      ].join(' '));
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / INVENTARIO_POR_PAGINA));
  if (paginaInventario > totalPaginas) paginaInventario = totalPaginas;
  const inicio = (paginaInventario - 1) * INVENTARIO_POR_PAGINA;
  const visiveis = filtrados.slice(inicio, inicio + INVENTARIO_POR_PAGINA);
  const faixaTexto = filtrados.length
    ? `Exibindo ${inicio + 1}–${inicio + visiveis.length} de ${filtrados.length} ${filtrados.length === 1 ? 'solução' : 'soluções'}`
    : '0 soluções cadastradas';

  const botoesPaginacao = totalPaginas > 1 ? `
    <div class="paginacao" role="navigation" aria-label="Paginação do inventário de software">
      <button type="button" class="pagina-btn pagina-seta" ${paginaInventario <= 1 ? 'disabled' : ''} onclick="irPaginaInventario(${paginaInventario - 1})">Anterior</button>
      ${Array.from({ length: totalPaginas }, (_, i) => {
        const num = i + 1;
        return `<button type="button" class="pagina-btn ${paginaInventario === num ? 'active' : ''}" onclick="irPaginaInventario(${num})">${num}</button>`;
      }).join('')}
      <button type="button" class="pagina-btn pagina-seta" ${paginaInventario >= totalPaginas ? 'disabled' : ''} onclick="irPaginaInventario(${paginaInventario + 1})">Próximo</button>
    </div>
  ` : '';

  if (inventarioViewMode === 'quadro') {
    return `
      <span id="inventario-total-texto" hidden>${inventarioSoftwareLista.length} ${inventarioSoftwareLista.length === 1 ? 'solução' : 'soluções'}</span>
      ${renderKanbanInventario(inventarioSoftwareLista, podeEditar)}
    `;
  }

  return `
    <section class="card auditoria-filtros-card">
      <div class="inventario-filtros-grid">
        <div class="auditoria-field">
          <label for="inv-busca">Buscar</label>
          <input id="inv-busca" type="search" maxlength="120" placeholder="Código, nome, sigla, gestor ou tecnologia..." value="${escapeHtml(filtroInvBusca)}" oninput="atualizarBuscaInventario(this.value)">
        </div>
        <div class="auditoria-field">
          <label for="inv-filtro-situacao">Situação</label>
          <select id="inv-filtro-situacao" onchange="filtroInvSituacao=this.value;paginaInventario=1;render()">
            <option value="">Todas</option>
            ${INVENTARIO_SITUACOES.map(s => `<option value="${escapeHtml(s)}" ${filtroInvSituacao === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
          </select>
        </div>
        <div class="auditoria-field">
          <label for="inv-filtro-categoria">Categoria</label>
          <select id="inv-filtro-categoria" onchange="filtroInvCategoria=this.value;paginaInventario=1;render()">
            <option value="">Todas</option>
            ${INVENTARIO_CATEGORIAS.map(c => `<option value="${escapeHtml(c)}" ${filtroInvCategoria === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>
        <div class="auditoria-field">
          <label for="inv-filtro-origem">Origem</label>
          <select id="inv-filtro-origem" onchange="filtroInvOrigem=this.value;paginaInventario=1;render()">
            <option value="">Todas</option>
            ${INVENTARIO_ORIGENS.map(o => `<option value="${escapeHtml(o)}" ${filtroInvOrigem === o ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}
          </select>
        </div>
        <div class="auditoria-field">
          <label for="inv-filtro-unidade">Unidade responsável</label>
          <select id="inv-filtro-unidade" onchange="filtroInvUnidade=this.value;paginaInventario=1;render()">
            <option value="">Todas</option>
            ${unidadesDisp.map(u => `<option value="${escapeHtml(u)}" ${filtroInvUnidade === u ? 'selected' : ''}>${escapeHtml(u)}</option>`).join('')}
          </select>
        </div>
        <div class="auditoria-filtros-limpar">
          <button type="button" class="secondary" onclick="limparFiltrosInventario()">Limpar filtros</button>
        </div>
      </div>
    </section>

    ${inventarioViewMode === 'quadro' ? `
      <span id="inventario-total-texto" hidden>${faixaTexto}</span>
      ${renderKanbanInventario(filtrados, podeEditar)}
    ` : `<section class="card projetos-tabela-card">
      <div class="projetos-tabela-topo">
        <div>
          <h3>Sistemas e soluções de software</h3>
          <p class="muted" id="inventario-total-texto">${faixaTexto} · Controle administrativo e de governança de TIC (sem valor contábil)</p>
        </div>
      </div>
      ${visiveis.length ? `
        <div class="projetos-tabela-wrap">
          <table class="projetos-tabela inventario-tabela">
            <thead>
              <tr>
                <th>Código</th>
                <th>Solução / Sigla</th>
                <th>Categoria / Origem</th>
                <th>Situação</th>
                <th>Gestores / Unidade</th>
                <th class="proj-th-acoes">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${visiveis.map(item => `
                <tr class="proj-row-clicavel" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">
                  <td><span class="inventario-codigo-pill">${escapeHtml(item.codigo || '—')}</span></td>
                  <td>
                    <div class="proj-titulo-cel">
                      <strong>${escapeHtml(item.nome)}${item.sigla ? `<span class="inventario-sigla-tag">${escapeHtml(item.sigla)}</span>` : ''}</strong>
                      <span>${escapeHtml(item.descricao ? (item.descricao.length > 90 ? `${item.descricao.slice(0, 87)}...` : item.descricao) : 'Sem descrição cadastrada')}</span>
                    </div>
                  </td>
                  <td>
                    <div class="proj-titulo-cel">
                      <strong>${escapeHtml(item.categoria)}</strong>
                      <span>${escapeHtml(item.origem)}</span>
                    </div>
                  </td>
                  <td><span class="dash-status-pill ${classeSituacaoSoftware(item.situacao)}">${escapeHtml(item.situacao)}</span></td>
                  <td>
                    <div class="proj-titulo-cel">
                      <strong>${escapeHtml(item.unidadeResponsavel || 'Sem unidade')}</strong>
                      <span>${escapeHtml([item.gestorTecnico ? `Téc.: ${item.gestorTecnico}` : '', item.gestorNegocio ? `Neg.: ${item.gestorNegocio}` : ''].filter(Boolean).join(' · ') || 'Gestores não informados')}</span>
                    </div>
                  </td>
                  <td class="proj-col-acoes" onclick="event.stopPropagation()">
                    <div class="actions">
                      <button type="button" class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml('inv-' + item.id)})" aria-label="Ações">⋮</button>
                      <div class="actions-dropdown" id="acoes-inv-${escapeHtml(item.id)}">
                        <button type="button" onclick="abrirFichaSoftwareInventario(${argumentoJsHtml(item.id)})">Ver ficha</button>
                        <button type="button" onclick="abrirHistoricoDoSoftware(${argumentoJsHtml(item.id)})">Histórico de mudanças</button>
                        ${podeEditar ? `
                          <button type="button" onclick="editarSoftwareInventario(${argumentoJsHtml(item.id)})">Editar</button>
                          <div class="divider"></div>
                          <button type="button" class="del" onclick="excluirSoftwareInventario(${argumentoJsHtml(item.id)})">Excluir</button>
                        ` : ''}
                      </div>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        ${totalPaginas > 1 ? `
          <div class="paginacao-rodape">
            <div class="paginacao-total-texto">Página ${paginaInventario} de ${totalPaginas}</div>
            ${botoesPaginacao}
          </div>
        ` : ''}
      ` : `
        <div class="tarefas-vazio">
          <h3>Nenhuma solução de software cadastrada</h3>
          <p>${inventarioSoftwareLista.length ? 'Ajuste os filtros acima para localizar outros sistemas.' : 'Cadastre o primeiro sistema ou solução de software do TRE-AC para iniciar o inventário e o histórico de alterações.'}</p>
          ${podeEditar ? '<button type="button" class="primary" onclick="abrirCadastroNovoSoftware()">+ Cadastrar primeiro software</button>' : ''}
        </div>
      `}
    </section>`}
  `;
}

function renderAbaFormularioInventario() {
  const editando = inventarioEditandoId
    ? inventarioSoftwareLista.find(s => s.id === inventarioEditandoId) || null
    : null;
  const v = editando || {
    codigo: sugerirProximoCodigoSoftware(),
    categoria: 'Sistema',
    origem: 'Desenvolvimento próprio',
    situacao: 'Em desenvolvimento',
    naturezaRegistro: INVENTARIO_NATUREZA_PADRAO,
    subsidioEvidenciacao: 'Pendente'
  };

  setTimeout(inicializarCamposFormularioInventario, 0);

  return `
    <section class="card auditoria-form-card">
      <div class="auditoria-form-head">
        <div>
          <h3>${editando ? `Editar software — ${escapeHtml(editando.codigo || editando.nome)}` : 'Cadastrar solução de software'}</h3>
          <p class="muted">Preencha os blocos da ficha cadastral conforme o padrão do Inventário de Sistemas e Soluções de Software do TRE-AC.</p>
        </div>
      </div>

      <form id="form-inventario-software" class="auditoria-form" onsubmit="salvarFormularioInventario(event)">
        <div class="inventario-form-secao">
          <div class="inventario-form-secao-titulo">
            <span class="inventario-form-secao-badge">A</span>
            <div><h4>Identificação e classificação</h4><small>Dados principais, categoria, origem, situação e unidades vinculadas</small></div>
          </div>
          <div class="auditoria-grid-3">
            <div class="auditoria-field">
              <label for="inv-codigo">Código do ativo <span class="required-mark">*</span></label>
              <input id="inv-codigo" type="text" maxlength="40" placeholder="Ex.: SW-001" value="${escapeHtml(v.codigo || '')}" required>
            </div>
            <div class="auditoria-field">
              <label for="inv-nome">Nome oficial <span class="required-mark">*</span></label>
              <input id="inv-nome" type="text" maxlength="160" placeholder="Ex.: Sistema de Gestão de Comissões" value="${escapeHtml(v.nome || '')}" required>
            </div>
            <div class="auditoria-field">
              <label for="inv-sigla">Sigla</label>
              <input id="inv-sigla" type="text" maxlength="40" placeholder="Ex.: AGRECOM" value="${escapeHtml(v.sigla || '')}">
            </div>
          </div>
          <div class="auditoria-grid-3">
            <div class="auditoria-field">
              <label for="inv-categoria">Categoria</label>
              <select id="inv-categoria">
                ${INVENTARIO_CATEGORIAS.map(c => `<option value="${escapeHtml(c)}" ${v.categoria === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div class="auditoria-field">
              <label for="inv-origem">Origem</label>
              <select id="inv-origem">
                ${INVENTARIO_ORIGENS.map(o => `<option value="${escapeHtml(o)}" ${v.origem === o ? 'selected' : ''}>${escapeHtml(o)}</option>`).join('')}
              </select>
            </div>
            <div class="auditoria-field">
              <label for="inv-situacao">Situação</label>
              <select id="inv-situacao">
                ${INVENTARIO_SITUACOES.map(s => `<option value="${escapeHtml(s)}" ${v.situacao === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-data-implantacao">Data de implantação</label>
              <input id="inv-data-implantacao" type="date" min="1900-01-01" max="9999-12-31" value="${escapeHtml(v.dataImplantacao || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-data-descontinuacao">Data de descontinuação (quando aplicável)</label>
              <input id="inv-data-descontinuacao" type="date" min="1900-01-01" max="9999-12-31" value="${escapeHtml(v.dataDescontinuacao || '')}">
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-unidade-usuaria">Unidade usuária</label>
              <select id="inv-unidade-usuaria">${opcoesSetorInventario(v.unidadeUsuaria, 'Selecione a unidade usuária')}</select>
            </div>
            <div class="auditoria-field">
              <label for="inv-unidade-responsavel">Unidade responsável</label>
              <select id="inv-unidade-responsavel">${opcoesSetorInventario(v.unidadeResponsavel, 'Selecione a unidade responsável')}</select>
            </div>
          </div>
          <div class="auditoria-field">
            <label for="inv-descricao">Descrição e finalidade</label>
            <textarea id="inv-descricao" rows="3" maxlength="2000" placeholder="Resumo do propósito institucional e das funcionalidades principais...">${escapeHtml(v.descricao || '')}</textarea>
          </div>
        </div>

        <div class="inventario-form-secao">
          <div class="inventario-form-secao-titulo">
            <span class="inventario-form-secao-badge">B</span>
            <div><h4>Responsabilidade e governança</h4><small>Gestores, equipe desenvolvedora, contratos, atos e alinhamento ao PDTI</small></div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-gestor-negocio">Gestor de negócio (responsável funcional)</label>
              <input id="inv-gestor-negocio" type="text" maxlength="120" placeholder="Busque pelo nome ou setor..." value="${escapeHtml(v.gestorNegocio || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-gestor-tecnico">Gestor técnico (STI)</label>
              <input id="inv-gestor-tecnico" type="text" maxlength="120" placeholder="Busque pelo nome ou setor..." value="${escapeHtml(v.gestorTecnico || '')}">
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-unidade-desenvolvedora">Unidade desenvolvedora</label>
              <select id="inv-unidade-desenvolvedora">${opcoesSetorInventario(v.unidadeDesenvolvedora, 'Selecione a unidade desenvolvedora')}</select>
            </div>
            <div class="auditoria-field">
              <label for="inv-ato-processo">Ato ou processo (Portaria, despacho ou SEI)</label>
              <input id="inv-ato-processo" type="text" maxlength="160" placeholder="Ex.: SEI 0001234-56.2026.6.01.8000" value="${escapeHtml(v.atoProcesso || '')}">
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-gestao-contratual">Gestão contratual (gestor/fiscal e contrato, quando houver)</label>
              <input id="inv-gestao-contratual" type="text" maxlength="400" placeholder="Ex.: Contrato nº 12/2025 — Fiscal: ..." value="${escapeHtml(v.gestaoContratual || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-alinhamento-estrategico">Alinhamento estratégico (PDTI e objetivos)</label>
              <input id="inv-alinhamento-estrategico" type="text" maxlength="400" placeholder="Ex.: PDTI 2025–2027 · OE 03" value="${escapeHtml(v.alinhamentoEstrategico || '')}">
            </div>
          </div>
        </div>

        <div class="inventario-form-secao">
          <div class="inventario-form-secao-titulo">
            <span class="inventario-form-secao-badge">C</span>
            <div><h4>Informações técnicas</h4><small>Tecnologias, hospedagem, acesso, código-fonte, integrações e documentação</small></div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-tecnologias">Tecnologias (linguagem, framework, banco e arquitetura)</label>
              <input id="inv-tecnologias" type="text" maxlength="600" placeholder="Ex.: Java, Spring Boot, PostgreSQL, REST" value="${escapeHtml(v.tecnologias || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-hospedagem">Hospedagem</label>
              <select id="inv-hospedagem">
                <option value="">Selecione...</option>
                ${INVENTARIO_HOSPEDAGENS.map(h => `<option value="${escapeHtml(h)}" ${v.hospedagem === h ? 'selected' : ''}>${escapeHtml(h)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-acesso">Acesso (URL e forma de autenticação)</label>
              <input id="inv-acesso" type="text" maxlength="400" placeholder="Ex.: https://... · Login institucional / SSO" value="${escapeHtml(v.acesso || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-codigo-fonte">Código-fonte (repositório e guarda)</label>
              <input id="inv-codigo-fonte" type="text" maxlength="400" placeholder="Ex.: GitLab interno TRE-AC / repositório institucional" value="${escapeHtml(v.codigoFonte || '')}">
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-integracoes">Integrações (APIs, sistemas e serviços relacionados)</label>
              <textarea id="inv-integracoes" rows="2" maxlength="800" placeholder="Ex.: SEI, PJe, AD/LDAP...">${escapeHtml(v.integracoes || '')}</textarea>
            </div>
            <div class="auditoria-field">
              <label for="inv-documentacao">Documentação (links técnicos, funcionais e manuais)</label>
              <textarea id="inv-documentacao" rows="2" maxlength="800" placeholder="Links ou localização dos manuais e documentos técnicos...">${escapeHtml(v.documentacao || '')}</textarea>
            </div>
          </div>
        </div>

        <div class="inventario-form-secao">
          <div class="inventario-form-secao-titulo">
            <span class="inventario-form-secao-badge">D</span>
            <div><h4>Ciclo de vida e manutenção</h4><small>Versão, sustentação, dependências, criticidade, pendências e continuidade</small></div>
          </div>
          <div class="auditoria-grid-3">
            <div class="auditoria-field">
              <label for="inv-versao-atual">Versão atual</label>
              <input id="inv-versao-atual" type="text" maxlength="60" placeholder="Ex.: 1.0.0" value="${escapeHtml(v.versaoAtual || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-data-ultima-atualizacao">Última atualização relevante</label>
              <input id="inv-data-ultima-atualizacao" type="date" min="1900-01-01" max="9999-12-31" value="${escapeHtml(v.dataUltimaAtualizacao || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-criticidade">Criticidade institucional</label>
              <select id="inv-criticidade">
                <option value="">Selecione...</option>
                ${INVENTARIO_CRITICIDADES.map(c => `<option value="${escapeHtml(c)}" ${v.criticidade === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-sustentacao">Sustentação (equipe responsável e frequência)</label>
              <input id="inv-sustentacao" type="text" maxlength="400" placeholder="Ex.: CSCOR / SDBD — manutenção contínua" value="${escapeHtml(v.sustentacao || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-continuidade">Continuidade (plano ou procedimentos)</label>
              <input id="inv-continuidade" type="text" maxlength="600" placeholder="Ex.: Backup diário e plano de contingência STI" value="${escapeHtml(v.continuidade || '')}">
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-dependencias">Dependências (bibliotecas e serviços externos)</label>
              <textarea id="inv-dependencias" rows="2" maxlength="800" placeholder="Bibliotecas, componentes e serviços externos relevantes...">${escapeHtml(v.dependencias || '')}</textarea>
            </div>
            <div class="auditoria-field">
              <label for="inv-pendencias">Pendências (débitos técnicos, limitações e riscos)</label>
              <textarea id="inv-pendencias" rows="2" maxlength="1000" placeholder="Débitos técnicos, limitações conhecidas ou riscos...">${escapeHtml(v.pendencias || '')}</textarea>
            </div>
          </div>
        </div>

        <div class="inventario-form-secao">
          <div class="inventario-form-secao-titulo">
            <span class="inventario-form-secao-badge">E</span>
            <div><h4>Controle administrativo e contábil</h4><small>Evidenciação para Notas Explicativas e orientações da unidade contábil</small></div>
          </div>
          <div class="auditoria-field">
            <label for="inv-natureza-registro">Natureza do registro</label>
            <input id="inv-natureza-registro" type="text" maxlength="400" value="${escapeHtml(v.naturezaRegistro || INVENTARIO_NATUREZA_PADRAO)}">
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-processo-administrativo">Processo administrativo (SEI)</label>
              <input id="inv-processo-administrativo" type="text" maxlength="200" placeholder="Número ou link do processo SEI" value="${escapeHtml(v.processoAdministrativo || '')}">
            </div>
            <div class="auditoria-field">
              <label for="inv-subsidio-evidenciacao">Subsídio à evidenciação</label>
              <select id="inv-subsidio-evidenciacao">
                <option value="">Selecione...</option>
                ${INVENTARIO_SUBSIDIOS.map(s => `<option value="${escapeHtml(s)}" ${v.subsidioEvidenciacao === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-origem-direitos">Origem e direitos (titularidade / propriedade intelectual)</label>
              <textarea id="inv-origem-direitos" rows="2" maxlength="600" placeholder="Titularidade institucional, cessão de direitos ou licença...">${escapeHtml(v.origemDireitos || '')}</textarea>
            </div>
            <div class="auditoria-field">
              <label for="inv-documentos-comprobatorios">Documentos comprobatórios</label>
              <textarea id="inv-documentos-comprobatorios" rows="2" maxlength="600" placeholder="Existência e localização de documentos relevantes...">${escapeHtml(v.documentosComprobatorios || '')}</textarea>
            </div>
          </div>
          <div class="auditoria-field">
            <label for="inv-observacoes-contabeis">Observações contábeis</label>
            <textarea id="inv-observacoes-contabeis" rows="2" maxlength="1000" placeholder="Orientações ou apontamentos da unidade contábil competente...">${escapeHtml(v.observacoesContabeis || '')}</textarea>
          </div>
        </div>

        <div class="inventario-form-secao">
          <div class="inventario-form-secao-titulo">
            <span class="inventario-form-secao-badge">F</span>
            <div><h4>Registro no histórico de mudanças</h4><small>Os campos alterados e o responsável são gravados automaticamente ao salvar</small></div>
          </div>
          <div class="auditoria-grid-2">
            <div class="auditoria-field">
              <label for="inv-hist-referencia">Referência / Processo SEI da alteração (opcional)</label>
              <input id="inv-hist-referencia" type="text" maxlength="200" placeholder="Documento ou processo SEI que fundamenta o registro">
            </div>
            <div class="auditoria-field">
              <label for="inv-hist-observacao">Motivo / Resumo adicional (opcional)</label>
              <input id="inv-hist-observacao" type="text" maxlength="400" placeholder="${editando ? 'Ex.: Atualização após entrada em produção' : 'Ex.: Levantamento inicial conforme despacho'}">
            </div>
          </div>
        </div>

        <div class="auditoria-form-actions">
          <button type="button" class="secondary" onclick="trocarAbaInventario('visualizacao')">Cancelar</button>
          <button type="submit" class="primary" id="btn-salvar-inventario">${editando ? 'Salvar alterações' : 'Cadastrar software'}</button>
        </div>
      </form>
    </section>
  `;
}

function renderAbaHistoricoInventario() {
  const mapaSoftwares = new Map();
  inventarioSoftwareLista.forEach(s => {
    mapaSoftwares.set(s.id, `${s.codigo ? `${s.codigo} — ` : ''}${s.nome}`);
  });
  inventarioHistoricoLista.forEach(h => {
    if (h.softwareId && !mapaSoftwares.has(h.softwareId)) {
      mapaSoftwares.set(h.softwareId, `${h.softwareCodigo ? `${h.softwareCodigo} — ` : ''}${h.softwareNome || h.softwareId} (excluído)`);
    }
  });
  const softwaresFiltro = [...mapaSoftwares.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));

  const termo = textoControle(filtroInvHistBusca).trim();
  const filtrados = inventarioHistoricoLista.filter(h => {
    if (filtroInvHistSoftware && h.softwareId !== filtroInvHistSoftware) return false;
    if (filtroInvHistAcao && h.acao !== filtroInvHistAcao) return false;
    if (termo) {
      const alvo = textoControle([
        h.softwareCodigo, h.softwareNome, h.acao, h.informacaoAlterada, h.descricao, h.responsavel, h.referencia
      ].join(' '));
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });

  const mapaGrupos = new Map();
  filtrados.forEach(h => {
    const chave = h.softwareId || `${h.softwareCodigo}:${h.softwareNome}` || h.id;
    const swAtivo = inventarioSoftwareLista.find(s => s.id === h.softwareId);
    if (!mapaGrupos.has(chave)) {
      mapaGrupos.set(chave, {
        softwareId: chave,
        codigo: swAtivo?.codigo || h.softwareCodigo || '',
        nome: swAtivo ? (swAtivo.sigla ? `${swAtivo.nome} (${swAtivo.sigla})` : swAtivo.nome) : (h.softwareNome || 'Software'),
        excluido: !swAtivo,
        ultimaData: h.data,
        ultimoResponsavel: h.responsavel || 'Usuário',
        ultimaAcao: h.acao,
        eventos: []
      });
    }
    mapaGrupos.get(chave).eventos.push(h);
  });

  const grupos = [...mapaGrupos.values()].sort((a, b) => String(b.ultimaData || '').localeCompare(String(a.ultimaData || '')));
  const totalPaginas = Math.max(1, Math.ceil(grupos.length / INVENTARIO_HIST_POR_PAGINA));
  if (paginaInvHistorico > totalPaginas) paginaInvHistorico = totalPaginas;
  const inicio = (paginaInvHistorico - 1) * INVENTARIO_HIST_POR_PAGINA;
  const visiveis = grupos.slice(inicio, inicio + INVENTARIO_HIST_POR_PAGINA);
  const faixaTexto = grupos.length
    ? `Exibindo ${inicio + 1}–${inicio + visiveis.length} de ${grupos.length} ${grupos.length === 1 ? 'software' : 'softwares'} (${filtrados.length} ${filtrados.length === 1 ? 'movimentação' : 'movimentações'})`
    : '0 softwares com alterações registradas';

  const botoesPaginacao = totalPaginas > 1 ? `
    <div class="paginacao" role="navigation" aria-label="Paginação do histórico de mudanças do inventário">
      <button type="button" class="pagina-btn pagina-seta" ${paginaInvHistorico <= 1 ? 'disabled' : ''} onclick="irPaginaInvHistorico(${paginaInvHistorico - 1})">Anterior</button>
      ${Array.from({ length: totalPaginas }, (_, i) => {
        const num = i + 1;
        return `<button type="button" class="pagina-btn ${paginaInvHistorico === num ? 'active' : ''}" onclick="irPaginaInvHistorico(${num})">${num}</button>`;
      }).join('')}
      <button type="button" class="pagina-btn pagina-seta" ${paginaInvHistorico >= totalPaginas ? 'disabled' : ''} onclick="irPaginaInvHistorico(${paginaInvHistorico + 1})">Próximo</button>
    </div>
  ` : '';

  const fmtDataHora = (iso) => (typeof formatarDataHistorico === 'function' ? formatarDataHistorico(iso) : iso);
  window._inventarioHistGruposCache = mapaGrupos;

  return `
    <section class="card auditoria-filtros-card">
      <div class="inventario-hist-filtros-grid">
        <div class="auditoria-field">
          <label for="inv-hist-busca">Buscar no histórico</label>
          <input id="inv-hist-busca" type="search" maxlength="120" placeholder="Software, campo alterado, responsável ou SEI..." value="${escapeHtml(filtroInvHistBusca)}" oninput="atualizarBuscaInvHistorico(this.value)">
        </div>
        <div class="auditoria-field">
          <label for="inv-hist-filtro-software">Software</label>
          <select id="inv-hist-filtro-software" onchange="filtroInvHistSoftware=this.value;inventarioHistAbertoId=this.value||null;paginaInvHistorico=1;render()">
            <option value="">Todos os softwares</option>
            ${softwaresFiltro.map(([id, rotulo]) => `<option value="${escapeHtml(id)}" ${filtroInvHistSoftware === id ? 'selected' : ''}>${escapeHtml(rotulo)}</option>`).join('')}
          </select>
        </div>
        <div class="auditoria-field">
          <label for="inv-hist-filtro-acao">Ação</label>
          <select id="inv-hist-filtro-acao" onchange="filtroInvHistAcao=this.value;paginaInvHistorico=1;render()">
            <option value="">Todas as ações</option>
            <option value="Cadastro" ${filtroInvHistAcao === 'Cadastro' ? 'selected' : ''}>Cadastro</option>
            <option value="Edição" ${filtroInvHistAcao === 'Edição' ? 'selected' : ''}>Edição</option>
            <option value="Exclusão" ${filtroInvHistAcao === 'Exclusão' ? 'selected' : ''}>Exclusão</option>
          </select>
        </div>
        <div class="auditoria-filtros-limpar">
          <button type="button" class="secondary" onclick="limparFiltrosInvHistorico()">Limpar</button>
        </div>
      </div>
    </section>

    <section class="card projetos-tabela-card">
      <div class="projetos-tabela-topo">
        <div>
          <h3>Histórico de mudanças por software</h3>
          <p class="muted">${faixaTexto} · Clique em um software para abrir a linha do tempo completa</p>
        </div>
      </div>
      ${visiveis.length ? `
        <div class="projetos-tabela-wrap">
          <table class="projetos-tabela">
            <thead>
              <tr>
                <th>Software</th>
                <th>Última ação</th>
                <th>Última atualização</th>
                <th>Movimentações</th>
                <th class="proj-th-acoes" style="text-align:right">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${visiveis.map(grupo => {
                const qtd = grupo.eventos.length;
                return `
                  <tr class="hist-row-clicavel inventario-hist-grupo" onclick="abrirModalHistoricoSoftware(${argumentoJsHtml(grupo.softwareId)})">
                    <td class="proj-col-nome">
                      <strong>${grupo.codigo ? `<span class="inventario-codigo-pill" style="margin-right:6px">${escapeHtml(grupo.codigo)}</span>` : ''}${escapeHtml(grupo.nome)}${grupo.excluido ? ' <span class="dash-status-pill status-vermelho">Excluído</span>' : ''}</strong>
                    </td>
                    <td class="proj-col-status"><span class="dash-status-pill ${classeAcaoInvHistorico(grupo.ultimaAcao)}">${escapeHtml(grupo.ultimaAcao)}</span></td>
                    <td class="proj-col-resp">${escapeHtml(fmtDataHora(grupo.ultimaData))} · ${escapeHtml(grupo.ultimoResponsavel)}</td>
                    <td class="proj-col-resp"><strong>${qtd}</strong> ${qtd === 1 ? 'alteração' : 'alterações'}</td>
                    <td class="proj-col-acoes" onclick="event.stopPropagation()">
                      <button type="button" class="secondary" onclick="abrirModalHistoricoSoftware(${argumentoJsHtml(grupo.softwareId)})">Ver histórico</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${totalPaginas > 1 ? `
          <div class="paginacao-rodape">
            <div class="paginacao-total-texto">Página ${paginaInvHistorico} de ${totalPaginas}</div>
            ${botoesPaginacao}
          </div>
        ` : ''}
      ` : `
        <div class="tarefas-vazio">
          <h3>Nenhuma mudança registrada</h3>
          <p>${inventarioHistoricoLista.length ? 'Ajuste os filtros acima para visualizar outros registros.' : 'Todo cadastro, edição ou exclusão feito no inventário aparecerá aqui agrupado por software.'}</p>
        </div>
      `}
    </section>
  `;
}

function obterInventarioFiltrado() {
  const termo = textoControle(filtroInvBusca).trim();
  return inventarioSoftwareLista.filter(item => {
    if (filtroInvSituacao && item.situacao !== filtroInvSituacao) return false;
    if (filtroInvCategoria && item.categoria !== filtroInvCategoria) return false;
    if (filtroInvOrigem && item.origem !== filtroInvOrigem) return false;
    if (filtroInvUnidade && item.unidadeResponsavel !== filtroInvUnidade) return false;
    if (termo) {
      const alvo = textoControle([
        item.codigo, item.nome, item.sigla, item.descricao, item.categoria, item.origem,
        item.unidadeResponsavel, item.unidadeUsuaria, item.gestorNegocio, item.gestorTecnico,
        item.tecnologias, item.atoProcesso, item.processoAdministrativo
      ].join(' '));
      if (!alvo.includes(termo)) return false;
    }
    return true;
  });
}

function exportarInventarioCsv() {
  const lista = obterInventarioFiltrado();
  const cab = ['Código', 'Nome', 'Sigla', 'Categoria', 'Origem', 'Situação', 'Unidade Responsável', 'Gestor de Negócio', 'Gestor Técnico', 'Tecnologias', 'Data Implantação'];
  const linhas = lista.map(s => [
    s.codigo, s.nome, s.sigla, s.categoria, s.origem, s.situacao,
    s.unidadeResponsavel, s.gestorNegocio, s.gestorTecnico, s.tecnologias, s.dataImplantacao
  ]);
  const dataArq = new Date().toISOString().slice(0, 10);
  baixarCsvRelatorio(`normatic-inventario-software-${dataArq}.csv`, cab, linhas);
  fecharModalDetalheLista?.();
  if (typeof notify === 'function') notify(`Planilha CSV gerada com ${lista.length} solução(ões).`);
}

function exportarInventarioPdf() {
  const lista = obterInventarioFiltrado();
  const cab = ['Código', 'Nome / Sigla', 'Categoria', 'Origem', 'Situação', 'Unidade Resp.', 'Gestor Técnico', 'Tecnologias'];
  const linhas = lista.map(s => [
    s.codigo, s.sigla ? `${s.nome} (${s.sigla})` : s.nome, s.categoria,
    s.origem, s.situacao, s.unidadeResponsavel, s.gestorTecnico || '—', s.tecnologias || '—'
  ]);
  fecharModalDetalheLista?.();
  imprimirHtmlRelatorio('Relatório do Inventário de Sistemas e Soluções de Software', `${lista.length} solução(ões) considerada(s) conforme filtros atuais`, cab, linhas);
}

function abrirExportacaoInventario() {
  const lista = obterInventarioFiltrado();
  if (!lista.length) {
    if (typeof notify === 'function') notify('Nenhuma solução de software encontrada para exportar.');
    return;
  }
  const prod = lista.filter(s => s.situacao === 'Produção').length;
  const dev = lista.filter(s => s.situacao === 'Em desenvolvimento' || s.situacao === 'Homologação').length;
  const desc = lista.filter(s => s.situacao === 'Descontinuado').length;
  if (typeof abrirModalDetalheLista === 'function') {
    abrirModalDetalheLista({
      titulo: 'Exportar Inventário de Software',
      subtitulo: `${lista.length} solução(ões) incluída(s) conforme os filtros atuais`,
      corpoHtml: `
        <div class="export-resumo-grid">
          <div class="export-resumo-item"><span>Total</span><strong>${lista.length}</strong></div>
          <div class="export-resumo-item"><span>Em produção</span><strong>${prod}</strong></div>
          <div class="export-resumo-item"><span>Desenv. / Homolog.</span><strong>${dev}</strong></div>
          <div class="export-resumo-item"><span>Descontinuados</span><strong>${desc}</strong></div>
        </div>
        <p class="muted" style="margin:14px 0 0;font-size:13px">Escolha o formato desejado para gerar o relatório do inventário de software:</p>
      `,
      acoesHtml: `<button type="button" class="secondary" onclick="exportarInventarioCsv()">Baixar Excel (CSV)</button><button type="button" class="primary" onclick="exportarInventarioPdf()">Gerar PDF / Imprimir</button>`
    });
  }
}

function painelInventarioSoftware() {
  if (!inventarioCarregado) {
    carregarInventarioLocal();
    inventarioCarregado = true;
    carregarInventarioSoftware().then(() => {
      if (typeof page !== 'undefined' && page === 'inventario') render();
    });
  }
  const podeEditar = !window.NormaticCloud?.enabled || ['admin', 'editor'].includes(window.NormaticCloud?.role);
  const corpo = abaInventario === 'cadastro'
    ? renderAbaFormularioInventario()
    : abaInventario === 'historico'
      ? renderAbaHistoricoInventario()
      : renderAbaVisualizacaoInventario();

  return `
    <div class="inventario-modulo">
      ${abaInventario !== 'cadastro' ? `
        <div class="auditoria-tabs" role="tablist" aria-label="Inventário de Software">
          <button type="button" class="secondary ${abaInventario === 'visualizacao' ? 'active' : ''}" onclick="trocarAbaInventario('visualizacao')">Visualização</button>
          <button type="button" class="secondary ${abaInventario === 'historico' ? 'active' : ''}" onclick="trocarAbaInventario('historico')">Histórico de mudanças${inventarioHistoricoLista.length ? ` (${inventarioHistoricoLista.length})` : ''}</button>
          ${abaInventario === 'visualizacao' && typeof renderToggleModoVisao === 'function' ? renderToggleModoVisao(inventarioViewMode, 'definirModoInventario', 'Modo de exibição do inventário') : ''}
        </div>
      ` : ''}
      ${corpo}
    </div>
  `;
}
