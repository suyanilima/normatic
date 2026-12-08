/* ===== HISTÓRICO DE MUDANÇAS COMPARTILHADO (NORMATIVOS E AUDITORIA) ===== */

const CHAVES_MUDANCAS_MODULO = Object.freeze({
  normativos: 'normatic:mudancas:normativos:v1',
  auditorias: 'normatic:mudancas:auditorias:v1'
});

const MUDANCAS_GRUPOS_POR_PAGINA = 10;

window._mudancasModuloCache = window._mudancasModuloCache || { normativos: null, auditorias: null };
window._mudancasModuloEstado = window._mudancasModuloEstado || {
  normativos: { busca: '', registroId: '', acao: '', abertoId: null, pagina: 1 },
  auditorias: { busca: '', registroId: '', acao: '', abertoId: null, pagina: 1 }
};
let _mudancasUsuarioEmail = '';

function obterJanelaPaiMudancas() {
  try {
    if (window.parent && window.parent !== window && typeof window.parent.registrarMudancaModulo === 'function') {
      return window.parent;
    }
  } catch (_) {}
  return null;
}

function normalizarEntradaMudanca(modulo, item, idx = 0) {
  const acaoRaw = String(item?.acao || 'Edição').trim();
  const acao = ['Cadastro', 'Edição', 'Renovação', 'Exclusão'].includes(acaoRaw) ? acaoRaw : 'Edição';
  const idBruto = String(item?.id || '').trim();
  const id = /^[A-Za-z0-9][A-Za-z0-9:_ .-]{0,99}$/.test(idBruto)
    ? idBruto
    : `mud-${modulo.slice(0, 3)}-${Date.now()}-${idx}`;
  return {
    id,
    modulo,
    registroId: String(item?.registroId || item?.registro_id || '').slice(0, 100),
    registroCodigo: String(item?.registroCodigo || item?.registro_codigo || '').slice(0, 80),
    registroNome: String(item?.registroNome || item?.registro_nome || '').slice(0, 240),
    acao,
    informacaoAlterada: String(item?.informacaoAlterada || item?.informacao_alterada || '').slice(0, 1000),
    descricao: String(item?.descricao || '').slice(0, 4000),
    responsavel: String(item?.responsavel || 'Usuário').slice(0, 160),
    referencia: String(item?.referencia || '').slice(0, 200),
    data: String(item?.data || item?.occurred_at || new Date().toISOString())
  };
}

function lerMudancasLocal(modulo) {
  if (Array.isArray(window._mudancasModuloCache[modulo])) return window._mudancasModuloCache[modulo];
  const chave = CHAVES_MUDANCAS_MODULO[modulo];
  if (!chave) return [];
  try {
    const raw = localStorage.getItem(chave);
    const parsed = raw ? JSON.parse(raw) : [];
    window._mudancasModuloCache[modulo] = Array.isArray(parsed)
      ? parsed.map((it, idx) => normalizarEntradaMudanca(modulo, it, idx))
      : [];
  } catch (_) {
    window._mudancasModuloCache[modulo] = [];
  }
  return window._mudancasModuloCache[modulo];
}

function salvarMudancasLocal(modulo, lista) {
  const chave = CHAVES_MUDANCAS_MODULO[modulo];
  if (!chave) return;
  window._mudancasModuloCache[modulo] = lista.map((it, idx) => normalizarEntradaMudanca(modulo, it, idx));
  try {
    localStorage.setItem(chave, JSON.stringify(window._mudancasModuloCache[modulo]));
  } catch (_) {}
}

async function obterEmailUsuarioMudancas() {
  if (_mudancasUsuarioEmail) return _mudancasUsuarioEmail;
  try {
    if (window.NormaticCloud?.enabled && typeof window.NormaticCloud.database === 'function') {
      const { data } = await window.NormaticCloud.database().auth.getSession();
      const email = data?.session?.user?.email || '';
      if (email) {
        _mudancasUsuarioEmail = email;
        return email;
      }
    }
  } catch (_) {}
  return '';
}

async function carregarMudancasModulo(modulo) {
  const pai = obterJanelaPaiMudancas();
  if (pai && typeof pai.carregarMudancasModulo === 'function') {
    return pai.carregarMudancasModulo(modulo);
  }
  lerMudancasLocal(modulo);
  obterEmailUsuarioMudancas();
  if (window.NormaticCloud?.enabled && window.NormaticCloud.ready && typeof window.NormaticCloud.readMudancasHistorico === 'function') {
    try {
      const remoto = await window.NormaticCloud.readMudancasHistorico(modulo, 500);
      if (Array.isArray(remoto)) {
        salvarMudancasLocal(modulo, remoto);
      }
    } catch (_) {
      /* Mantém cache local se a leitura em nuvem falhar. */
    }
  }
  return lerMudancasLocal(modulo);
}

function gerarIdMudanca(modulo) {
  const pref = modulo === 'normativos' ? 'mud-doc' : 'mud-aud';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${pref}-${crypto.randomUUID()}`;
  }
  return `${pref}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function registrarMudancaModulo(modulo, dados = {}) {
  const pai = obterJanelaPaiMudancas();
  if (pai) return pai.registrarMudancaModulo(modulo, dados);
  if (!CHAVES_MUDANCAS_MODULO[modulo]) return null;

  const emailLogado = await obterEmailUsuarioMudancas();
  const entrada = normalizarEntradaMudanca(modulo, {
    id: dados.id || gerarIdMudanca(modulo),
    modulo,
    registroId: dados.registroId || '',
    registroCodigo: dados.registroCodigo || '',
    registroNome: dados.registroNome || '',
    acao: dados.acao || 'Edição',
    informacaoAlterada: dados.informacaoAlterada || '',
    descricao: dados.descricao || '',
    responsavel: emailLogado || dados.responsavel || 'Usuário local',
    referencia: dados.referencia || '',
    data: dados.data || new Date().toISOString()
  });

  const atual = lerMudancasLocal(modulo);
  salvarMudancasLocal(modulo, [entrada, ...atual]);

  if (window.NormaticCloud?.enabled && window.NormaticCloud.ready && typeof window.NormaticCloud.addMudancaHistorico === 'function') {
    try {
      await window.NormaticCloud.addMudancaHistorico(entrada);
    } catch (_) {
      /* Mantém salvo localmente sem interromper o fluxo principal. */
    }
  }
  return entrada;
}

function classeAcaoMudanca(acao) {
  if (acao === 'Cadastro') return 'status-verde';
  if (acao === 'Edição') return 'status-ambar';
  if (acao === 'Renovação') return 'status-azul';
  if (acao === 'Exclusão') return 'status-vermelho';
  return 'status-neutro';
}

function converterDataLegadoParaIso(dataBr) {
  const s = String(dataBr || '').trim();
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}T${m[4] || '12'}:${m[5] || '00'}:00.000Z`;
  return s || new Date().toISOString();
}

function obterEventosCombinadosNormativos() {
  const registrados = lerMudancasLocal('normativos');
  const docsAtuais = typeof dadosControle === 'function' ? dadosControle('documentos') : [];
  const porRegistro = new Set(registrados.map(r => r.registroId));
  const legados = [];

  docsAtuais.forEach(doc => {
    if (!doc?.id || porRegistro.has(doc.id)) return;
    const hist = Array.isArray(doc.historico) ? doc.historico : [];
    const seiFormatado = doc.sei && typeof formatarNumeroSei === 'function' ? formatarNumeroSei(doc.sei) : (doc.sei || '');
    hist.forEach((h, idx) => {
      const acao = h.tipo === 'criacao' ? 'Cadastro' : h.tipo === 'renovacao' ? 'Renovação' : 'Edição';
      legados.push(normalizarEntradaMudanca('normativos', {
        id: `leg-doc-${doc.id}-${idx}`,
        registroId: doc.id,
        registroCodigo: seiFormatado || doc.tipo || '',
        registroNome: doc.nome || 'Documento',
        acao,
        informacaoAlterada: acao === 'Cadastro' ? 'Cadastro inicial' : acao === 'Renovação' ? 'Renovação de vigência' : 'Edição cadastral',
        descricao: h.texto || 'Registro anterior no histórico do documento.',
        responsavel: h.responsavel || doc.gestorNome || 'Usuário',
        referencia: seiFormatado,
        data: converterDataLegadoParaIso(h.data)
      }, idx));
    });
  });

  return [...registrados, ...legados].sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
}

function atualizarBuscaMudancasModulo(modulo, valor) {
  const idInput = `mud-busca-${modulo}`;
  const input = document.getElementById(idInput);
  const caret = input?.selectionStart;
  const st = window._mudancasModuloEstado[modulo];
  st.busca = valor;
  st.pagina = 1;
  render();
  const novo = document.getElementById(idInput);
  novo?.focus();
  if (caret != null) novo?.setSelectionRange?.(caret, caret);
}

function filtrarRegistroMudancasModulo(modulo, registroId) {
  const st = window._mudancasModuloEstado[modulo];
  st.registroId = registroId || '';
  st.abertoId = registroId || null;
  st.pagina = 1;
  render();
}

function filtrarAcaoMudancasModulo(modulo, acao) {
  const st = window._mudancasModuloEstado[modulo];
  st.acao = acao || '';
  st.pagina = 1;
  render();
}

function limparFiltrosMudancasModulo(modulo) {
  const st = window._mudancasModuloEstado[modulo];
  st.busca = '';
  st.registroId = '';
  st.acao = '';
  st.abertoId = null;
  st.pagina = 1;
  render();
}

function renderTimelineEventosModal(eventos, classeAcaoFn, fmtDataHoraFn) {
  return `
    <div class="modal-timeline-lista">
      ${eventos.map(h => {
        const cls = classeAcaoFn(h.acao);
        return `
          <article class="modal-timeline-item">
            <span class="modal-timeline-ponto ${cls}" aria-hidden="true"></span>
            <div class="modal-timeline-topo">
              <div class="modal-timeline-esq">
                <span class="dash-status-pill ${cls}">${escapeHtml(h.acao)}</span>
                <strong>${escapeHtml(h.informacaoAlterada || 'Alteração registrada')}</strong>
              </div>
              <span class="modal-timeline-data">${escapeHtml(fmtDataHoraFn(h.data))}</span>
            </div>
            <p class="modal-timeline-desc">${escapeHtml(h.descricao || '—')}</p>
            <div class="modal-timeline-meta">
              <span><strong>Responsável:</strong> ${escapeHtml(h.responsavel || 'Usuário')}</span>
              ${h.referencia ? `<span><strong>Referência SEI:</strong> ${escapeHtml(h.referencia)}</span>` : ''}
            </div>
          </article>
        `;
      }).join('')}
    </div>
  `;
}

function abrirModalMudancasGrupo(modulo, registroId) {
  const mapa = window._mudancasGruposCache?.[modulo];
  const grupo = mapa?.get(registroId);
  if (!grupo || typeof abrirModalDetalheLista !== 'function') return;
  const fmtDataHora = (iso) => (typeof formatarDataHistorico === 'function' ? formatarDataHistorico(iso) : iso);
  const qtd = grupo.eventos.length;
  const titulo = grupo.codigo ? `${grupo.codigo} · ${grupo.nome}` : grupo.nome;
  const subtitulo = `${qtd} ${qtd === 1 ? 'movimentação registrada' : 'movimentações registradas'}${grupo.excluido ? ' · Registro excluído' : ''}`;
  abrirModalDetalheLista({
    titulo,
    subtitulo,
    corpoHtml: renderTimelineEventosModal(grupo.eventos, classeAcaoMudanca, fmtDataHora)
  });
}

function alternarGrupoMudancasModulo(modulo, registroId) {
  abrirModalMudancasGrupo(modulo, registroId);
}

function irPaginaMudancasModulo(modulo, pagina) {
  const st = window._mudancasModuloEstado[modulo];
  st.pagina = Math.max(1, Number(pagina) || 1);
  render();
}

function renderPainelMudancasModulo(modulo, opcoes = {}) {
  const st = window._mudancasModuloEstado[modulo];
  const eventos = modulo === 'normativos' ? obterEventosCombinadosNormativos() : lerMudancasLocal(modulo);
  const registrosAtivos = opcoes.registrosAtivos || [];
  const mapaAtivos = new Map(registrosAtivos.map(r => [r.id, r]));

  const rotuloSingular = opcoes.singular || 'registro';
  const rotuloPlural = opcoes.plural || 'registros';
  const titulo = opcoes.titulo || 'Histórico de mudanças';
  const acoesDisponiveis = opcoes.acoes || ['Cadastro', 'Edição', 'Exclusão'];

  const mapaSelect = new Map();
  registrosAtivos.forEach(r => {
    mapaSelect.set(r.id, r.codigo ? `${r.codigo} — ${r.nome}` : r.nome);
  });
  eventos.forEach(h => {
    if (h.registroId && !mapaSelect.has(h.registroId)) {
      mapaSelect.set(h.registroId, `${h.registroCodigo ? `${h.registroCodigo} — ` : ''}${h.registroNome || h.registroId} (excluído)`);
    }
  });
  const opcoesSelect = [...mapaSelect.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));

  const termo = typeof textoControle === 'function' ? textoControle(st.busca).trim() : String(st.busca || '').trim().toLowerCase();
  const filtrados = eventos.filter(h => {
    if (st.registroId && h.registroId !== st.registroId) return false;
    if (st.acao && h.acao !== st.acao) return false;
    if (termo) {
      const alvo = [h.registroCodigo, h.registroNome, h.acao, h.informacaoAlterada, h.descricao, h.responsavel, h.referencia].join(' ');
      const norm = typeof textoControle === 'function' ? textoControle(alvo) : alvo.toLowerCase();
      if (!norm.includes(termo)) return false;
    }
    return true;
  });

  const mapaGrupos = new Map();
  filtrados.forEach(h => {
    const chave = h.registroId || `${h.registroCodigo}:${h.registroNome}` || h.id;
    const ativo = mapaAtivos.get(h.registroId);
    if (!mapaGrupos.has(chave)) {
      mapaGrupos.set(chave, {
        registroId: chave,
        codigo: ativo?.codigo || h.registroCodigo || '',
        nome: ativo?.nome || h.registroNome || rotuloSingular,
        excluido: !ativo,
        ultimaData: h.data,
        ultimoResponsavel: h.responsavel || 'Usuário',
        ultimaAcao: h.acao,
        eventos: []
      });
    }
    mapaGrupos.get(chave).eventos.push(h);
  });

  const grupos = [...mapaGrupos.values()].sort((a, b) => String(b.ultimaData || '').localeCompare(String(a.ultimaData || '')));
  const totalPaginas = Math.max(1, Math.ceil(grupos.length / MUDANCAS_GRUPOS_POR_PAGINA));
  if (st.pagina > totalPaginas) st.pagina = totalPaginas;
  const inicio = (st.pagina - 1) * MUDANCAS_GRUPOS_POR_PAGINA;
  const visiveis = grupos.slice(inicio, inicio + MUDANCAS_GRUPOS_POR_PAGINA);
  const faixaTexto = grupos.length
    ? `Exibindo ${inicio + 1}–${inicio + visiveis.length} de ${grupos.length} ${grupos.length === 1 ? rotuloSingular : rotuloPlural} (${filtrados.length} ${filtrados.length === 1 ? 'movimentação' : 'movimentações'})`
    : `0 ${rotuloPlural} com alterações registradas`;

  const botoesPaginacao = totalPaginas > 1 ? `
    <div class="paginacao" role="navigation" aria-label="Paginação do histórico de mudanças">
      <button type="button" class="pagina-btn pagina-seta" ${st.pagina <= 1 ? 'disabled' : ''} onclick="irPaginaMudancasModulo(${argumentoJsHtml(modulo)},${st.pagina - 1})">Anterior</button>
      ${Array.from({ length: totalPaginas }, (_, i) => {
        const num = i + 1;
        return `<button type="button" class="pagina-btn ${st.pagina === num ? 'active' : ''}" onclick="irPaginaMudancasModulo(${argumentoJsHtml(modulo)},${num})">${num}</button>`;
      }).join('')}
      <button type="button" class="pagina-btn pagina-seta" ${st.pagina >= totalPaginas ? 'disabled' : ''} onclick="irPaginaMudancasModulo(${argumentoJsHtml(modulo)},${st.pagina + 1})">Próximo</button>
    </div>
  ` : '';

  const fmtDataHora = (iso) => (typeof formatarDataHistorico === 'function' ? formatarDataHistorico(iso) : iso);
  if (!window._mudancasGruposCache) window._mudancasGruposCache = {};
  window._mudancasGruposCache[modulo] = mapaGrupos;

  return `
    <div class="inventario-modulo mudancas-modulo" data-mudancas-modulo="${escapeHtml(modulo)}">
      <section class="card auditoria-filtros-card">
        <div class="inventario-hist-filtros-grid">
          <div class="auditoria-field">
            <label for="mud-busca-${escapeHtml(modulo)}">Buscar no histórico</label>
            <input id="mud-busca-${escapeHtml(modulo)}" type="search" maxlength="120" placeholder="Nome, campo alterado, responsável ou SEI..." value="${escapeHtml(st.busca)}" oninput="atualizarBuscaMudancasModulo(${argumentoJsHtml(modulo)},this.value)">
          </div>
          <div class="auditoria-field">
            <label for="mud-filtro-reg-${escapeHtml(modulo)}">${escapeHtml(opcoes.rotuloSelect || 'Registro')}</label>
            <select id="mud-filtro-reg-${escapeHtml(modulo)}" onchange="filtrarRegistroMudancasModulo(${argumentoJsHtml(modulo)},this.value)">
              <option value="">Todos</option>
              ${opcoesSelect.map(([id, rotulo]) => `<option value="${escapeHtml(id)}" ${st.registroId === id ? 'selected' : ''}>${escapeHtml(rotulo)}</option>`).join('')}
            </select>
          </div>
          <div class="auditoria-field">
            <label for="mud-filtro-acao-${escapeHtml(modulo)}">Ação</label>
            <select id="mud-filtro-acao-${escapeHtml(modulo)}" onchange="filtrarAcaoMudancasModulo(${argumentoJsHtml(modulo)},this.value)">
              <option value="">Todas as ações</option>
              ${acoesDisponiveis.map(a => `<option value="${escapeHtml(a)}" ${st.acao === a ? 'selected' : ''}>${escapeHtml(a)}</option>`).join('')}
            </select>
          </div>
          <div class="auditoria-filtros-limpar">
            <button type="button" class="secondary" onclick="limparFiltrosMudancasModulo(${argumentoJsHtml(modulo)})">Limpar</button>
          </div>
        </div>
      </section>

      <section class="card projetos-tabela-card">
        <div class="projetos-tabela-topo">
          <div>
            <h3>${escapeHtml(titulo)}</h3>
            <p class="muted">${faixaTexto} · Clique em um item para abrir a linha do tempo completa</p>
          </div>
        </div>
        ${visiveis.length ? `
          <div class="projetos-tabela-wrap">
            <table class="projetos-tabela">
              <thead>
                <tr>
                  <th>Registro</th>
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
                    <tr class="hist-row-clicavel inventario-hist-grupo" onclick="abrirModalMudancasGrupo(${argumentoJsHtml(modulo)},${argumentoJsHtml(grupo.registroId)})">
                      <td class="proj-col-nome">
                        <strong>${grupo.codigo ? `<span class="inventario-codigo-pill" style="margin-right:6px">${escapeHtml(grupo.codigo)}</span>` : ''}${escapeHtml(grupo.nome)}${grupo.excluido ? ' <span class="dash-status-pill status-vermelho">Excluído</span>' : ''}</strong>
                      </td>
                      <td class="proj-col-status"><span class="dash-status-pill ${classeAcaoMudanca(grupo.ultimaAcao)}">${escapeHtml(grupo.ultimaAcao)}</span></td>
                      <td class="proj-col-resp">${escapeHtml(fmtDataHora(grupo.ultimaData))} · ${escapeHtml(grupo.ultimoResponsavel)}</td>
                      <td class="proj-col-resp"><strong>${qtd}</strong> ${qtd === 1 ? 'alteração' : 'alterações'}</td>
                      <td class="proj-col-acoes" onclick="event.stopPropagation()">
                        <button type="button" class="secondary" onclick="abrirModalMudancasGrupo(${argumentoJsHtml(modulo)},${argumentoJsHtml(grupo.registroId)})">Ver histórico</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          ${totalPaginas > 1 ? `
            <div class="paginacao-rodape">
              <div class="paginacao-total-texto">Página ${st.pagina} de ${totalPaginas}</div>
              ${botoesPaginacao}
            </div>
          ` : ''}
        ` : `
          <div class="tarefas-vazio">
            <h3>Nenhuma mudança registrada</h3>
            <p>${eventos.length ? 'Ajuste os filtros acima para visualizar outros registros.' : 'Todo cadastro, edição ou exclusão aparecerá aqui automaticamente agrupado por item.'}</p>
          </div>
        `}
      </section>
    </div>
  `;
}
