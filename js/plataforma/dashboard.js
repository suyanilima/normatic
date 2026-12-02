/* ===== DASHBOARD UNIFICADO (BARRA LIMPA NO TOPO + VISÃO GERAL ALINHADA + CARDS POR MÓDULO) ===== */

const DASHBOARD_MODULOS = [
  { id: 'normativos', nome: 'Normativos', nomeCurto: 'Normativos', cor: '#1351B4', rota: 'normativos' },
  { id: 'atas', nome: 'Atas', nomeCurto: 'Atas', cor: '#16A34A', rota: 'minutas' },
  { id: 'tarefas', nome: 'Tarefas', nomeCurto: 'Tarefas', cor: '#059669', rota: 'tarefas' },
  { id: 'projetos', nome: 'Projetos', nomeCurto: 'Projetos', cor: '#D97706', rota: 'projetos' },
  { id: 'reunioes', nome: 'Reuniões', nomeCurto: 'Reuniões', cor: '#0EA5E9', rota: 'reunioes' },
  { id: 'auditorias', nome: 'Auditoria', nomeCurto: 'Auditoria', cor: '#DC2626', rota: 'auditorias' },
  { id: 'inventario', nome: 'Inventário de Software', nomeCurto: 'Inventário', cor: '#0891B2', rota: 'inventario' }
];

const dashboardFiltroModulos = new Set();
const dashboardFiltroStatus = new Set();
let dashboardStatusMenuAberto = false;

if (typeof document !== 'undefined') {
  document.addEventListener('click', (ev) => {
    if (!dashboardStatusMenuAberto) return;
    if (ev.target && ev.target.closest && ev.target.closest('.dash-status-dropdown')) return;
    dashboardStatusMenuAberto = false;
    const menu = document.querySelector('.dash-status-dropdown');
    if (menu) menu.classList.remove('aberto');
  });
}

function corStatusDashboard(status) {
  const s = String(status || '').toLocaleLowerCase('pt-BR');
  if (s.includes('não implement') || s.includes('vencid') || s.includes('cancelad') || s.includes('descontinu')) return '#DC2626';
  if (s.includes('sem normativo') || s.includes('pausad')) return '#64748B';
  if (s.includes('em implement') || s.includes('em andamento') || s.includes('a vencer') || s.includes('alerta') || s.includes('remarc') || s.includes('reagend') || s.includes('revis') || s.includes('suspens') || s.includes('homologa')) return '#D97706';
  if (s.includes('implementad') || s.includes('vigente') || s.includes('concluíd') || s.includes('concluid') || s.includes('realizad') || s.includes('produ')) return '#16A34A';
  if (s.includes('agendad') || s.includes('ativo') || s.includes('a fazer') || s.includes('pendente') || s.includes('desenvolv')) return '#2563EB';
  return '#64748B';
}

function classificarSituacaoGeralDashboard(status) {
  const s = String(status || '').toLocaleLowerCase('pt-BR');
  if (s.includes('não implement') || s.includes('vencid') || s.includes('cancelad') || s.includes('descontinu') || s.includes('suspens')) {
    return 'critico';
  }
  if (s.includes('em implement') || s.includes('em andamento') || s.includes('a vencer') || s.includes('homologa') || s.includes('remarc') || s.includes('reagend') || s.includes('revis')) {
    return 'andamento';
  }
  if (s.includes('implementad') || s.includes('vigente') || s.includes('concluíd') || s.includes('concluid') || s.includes('realizad') || s.includes('produ')) {
    return 'em_dia';
  }
  return 'pendente';
}

function calcularStatusNormativoDashboard(doc) {
  if (doc?.semNormativo || doc?.tipo === 'Sem normativo') return 'Sem normativo';
  const dataFim = String(doc?.data || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataFim)) return 'Vigente';
  const hoje = new Date();
  const hojeZero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const [a, m, d] = dataFim.split('-').map(Number);
  const venc = new Date(a, m - 1, d);
  const diffDias = Math.ceil((venc - hojeZero) / 86400000);
  if (diffDias < 0) return 'Vencido';
  if (diffDias <= 90) return 'A vencer';
  return 'Vigente';
}

function coletarDadosBrutosDashboard() {
  let listaDocs = [];
  try {
    if (window.NormaticCloud?.enabled) listaDocs = window.NormaticCloud.readCollection('documentos') || [];
    else listaDocs = JSON.parse(localStorage.getItem('igov:documentos') || '[]');
  } catch (_) { listaDocs = []; }
  if (!Array.isArray(listaDocs)) listaDocs = [];

  if (typeof auditoriasCarregadas !== 'undefined' && !auditoriasCarregadas && typeof carregarAuditoriasLocal === 'function') {
    auditoriasLista = carregarAuditoriasLocal();
    auditoriasCarregadas = true;
  }
  const listaAud = typeof auditoriasLista !== 'undefined' && Array.isArray(auditoriasLista) ? auditoriasLista : [];
  const listaReu = typeof reunioes !== 'undefined' && Array.isArray(reunioes) ? reunioes : [];
  const listaAtas = typeof minutasHistorico !== 'undefined' && Array.isArray(minutasHistorico) ? minutasHistorico : [];
  const listaProj = typeof DATA !== 'undefined' && Array.isArray(DATA.projetos) ? DATA.projetos : [];
  const listaTar = typeof DATA !== 'undefined' && Array.isArray(DATA.tarefas) ? DATA.tarefas : [];

  if (typeof inventarioCarregado !== 'undefined' && !inventarioCarregado && typeof carregarInventarioLocal === 'function') {
    carregarInventarioLocal();
    inventarioCarregado = true;
  }
  const listaInv = typeof inventarioSoftwareLista !== 'undefined' && Array.isArray(inventarioSoftwareLista) ? inventarioSoftwareLista : [];

  return { listaDocs, listaAud, listaReu, listaAtas, listaProj, listaTar, listaInv };
}

function coletarRegistrosDashboard() {
  const { listaDocs, listaAud, listaReu, listaAtas, listaProj, listaTar, listaInv } = coletarDadosBrutosDashboard();
  const itens = [];

  listaDocs.forEach(doc => {
    itens.push({
      id: doc.id,
      modulo: 'normativos',
      status: calcularStatusNormativoDashboard(doc),
      grupo: doc.unidade || doc.gestorSetor || 'Sem unidade'
    });
  });

  listaAtas.forEach(m => {
    itens.push({
      id: m.id,
      modulo: 'atas',
      status: m.concluida || m.status === 'Concluída' ? 'Concluída' : 'Em andamento',
      grupo: m.reuniao?.frequencia || 'Geral'
    });
  });

  listaTar.forEach(t => {
    const st = typeof taskStatus === 'function' ? taskStatus(t) : (t.status || 'A fazer');
    const rotulo = st === 'A fazer' ? 'Pendente' : st;
    itens.push({
      id: t.id,
      modulo: 'tarefas',
      status: rotulo,
      grupo: t.responsavel || 'Sem responsável'
    });
  });

  listaProj.forEach(p => {
    itens.push({
      id: p.id,
      modulo: 'projetos',
      status: p.status || 'Ativo',
      grupo: p.responsavel || 'Sem responsável'
    });
  });

  listaReu.forEach(r => {
    const sit = typeof obterSituacaoReuniao === 'function' ? obterSituacaoReuniao(r) : (r.situacao || 'Agendada');
    itens.push({
      id: r.id,
      modulo: 'reunioes',
      status: sit,
      grupo: r.frequencia || r.setor || 'Geral'
    });
  });

  listaAud.forEach(aud => {
    itens.push({
      id: aud.id,
      modulo: 'auditorias',
      status: aud.status || 'Não implementada',
      grupo: aud.unidadeResponsavel || 'Sem unidade'
    });
  });

  listaInv.forEach(sw => {
    itens.push({
      id: sw.id,
      modulo: 'inventario',
      status: sw.situacao || 'Em desenvolvimento',
      grupo: sw.unidadeResponsavel || 'Sem unidade'
    });
  });

  return itens;
}

function alternarFiltroModuloDashboard(moduloId) {
  if (dashboardFiltroModulos.has(moduloId)) dashboardFiltroModulos.delete(moduloId);
  else dashboardFiltroModulos.add(moduloId);
  render();
}

function selecionarVisaoGeralDashboard() {
  dashboardFiltroModulos.clear();
  render();
}

function alternarMenuStatusDashboard() {
  dashboardStatusMenuAberto = !dashboardStatusMenuAberto;
  const menu = document.querySelector('.dash-status-dropdown');
  if (menu) menu.classList.toggle('aberto', dashboardStatusMenuAberto);
}

function alternarFiltroStatusDashboard(status) {
  if (dashboardFiltroStatus.has(status)) dashboardFiltroStatus.delete(status);
  else dashboardFiltroStatus.add(status);
  render();
}

function limparFiltrosDashboard() {
  dashboardFiltroModulos.clear();
  dashboardFiltroStatus.clear();
  dashboardStatusMenuAberto = false;
  render();
}

function renderAnelExecutivoDashboard(series, total, valorCentro, rotuloPrincipal, grande = false) {
  const raio = 50;
  const circ = 2 * Math.PI * raio;
  let acumulado = 0;

  const fatias = total > 0
    ? series.filter(s => s.qtd > 0).map(s => {
        const comp = (s.qtd / total) * circ;
        const offset = -acumulado;
        acumulado += comp;
        return `<circle cx="64" cy="64" r="${raio}" fill="none" stroke="${s.cor}" stroke-width="15" stroke-dasharray="${comp.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 64 64)"><title>${escapeHtml(s.rotulo)}: ${s.qtd}</title></circle>`;
      }).join('')
    : '';

  return `
    <div class="dash-exec-anel-box ${grande ? 'is-grande' : ''}">
      <svg viewBox="0 0 128 128" class="dash-donut-svg dash-exec-svg" role="img" aria-label="${escapeHtml(String(valorCentro))} ${escapeHtml(rotuloPrincipal)}">
        <circle cx="64" cy="64" r="${raio}" fill="none" stroke="#E5ECF5" stroke-width="15"></circle>
        ${fatias}
      </svg>
      <div class="dash-exec-anel-centro">
        <strong>${escapeHtml(String(valorCentro))}</strong>
        <span>${escapeHtml(rotuloPrincipal)}</span>
      </div>
    </div>
  `;
}

function montarCardModuloExecutivo(config) {
  const total = config.series.reduce((acc, s) => acc + s.qtd, 0);
  const valorCentro = config.valorCentro !== undefined
    ? config.valorCentro
    : `${total > 0 ? Math.round((config.principalQtd / total) * 100) : 0}%`;

  const linhasHtml = config.series.map(s => `
    <div class="dash-exec-linha">
      <span class="dash-exec-linha-esq">
        <i class="dash-exec-dot" style="background:${s.cor}"></i>
        <span>${escapeHtml(s.rotulo)}</span>
      </span>
      <strong class="dash-exec-linha-val">${s.qtd}</strong>
    </div>
  `).join('');

  const barrasHtml = config.grupos.length
    ? `<div class="dash-exec-grupos-lista ${config.grupos.length > 4 ? 'com-rolagem' : ''}">
        ${config.grupos.map(g => {
          const pct = g.total > 0 ? Math.round((g.destaque / g.total) * 100) : 0;
          const largura = g.destaque > 0 ? Math.max(8, pct) : 0;
          return `
            <div class="dash-exec-grupo-row">
              <strong class="dash-exec-grupo-nome" title="${escapeHtml(g.nome)}">${escapeHtml(g.nome)}</strong>
              <div class="dash-exec-grupo-trilha">
                <div class="dash-exec-grupo-fill" style="width:${largura}%;background:${g.cor || '#1351B4'}"></div>
              </div>
              <span class="dash-exec-grupo-texto">${escapeHtml(g.texto)}</span>
            </div>
          `;
        }).join('')}
      </div>`
    : `<div class="dash-exec-vazio-box">${escapeHtml(config.textoVazio)}</div>`;

  return `
    <section class="card dash-exec-card" data-dash-modulo="${escapeHtml(config.id)}">
      <header class="dash-exec-head">
        <div>
          <h3>${escapeHtml(config.titulo)}</h3>
          <p>${escapeHtml(config.subtitulo)}</p>
        </div>
        <button type="button" class="dash-exec-btn" onclick="go(${argumentoJsHtml(config.rota)})">${escapeHtml(config.textoBotao)}</button>
      </header>

      <div class="dash-exec-corpo">
        ${renderAnelExecutivoDashboard(config.series, total, valorCentro, config.rotuloCentro)}
        <div class="dash-exec-legenda">${linhasHtml}</div>
      </div>

      <div class="dash-exec-rodape">
        <span class="dash-exec-kicker">${escapeHtml(config.tituloRodape)}</span>
        ${barrasHtml}
      </div>
    </section>
  `;
}

function renderVisaoGeralSistemaDashboard(exibidos) {
  let emDia = 0;
  let andamento = 0;
  let pendentes = 0;
  let criticos = 0;

  exibidos.forEach(item => {
    const cat = classificarSituacaoGeralDashboard(item.status);
    if (cat === 'em_dia') emDia += 1;
    else if (cat === 'andamento') andamento += 1;
    else if (cat === 'critico') criticos += 1;
    else pendentes += 1;
  });

  const total = exibidos.length;
  const pctEmDia = total > 0 ? Math.round((emDia / total) * 100) : 0;
  const seriesGeral = [
    { rotulo: 'Em dia / Concluídos', qtd: emDia, cor: '#168821' },
    { rotulo: 'Em andamento', qtd: andamento, cor: '#C57B00' },
    { rotulo: 'Pendentes / Agendados', qtd: pendentes, cor: '#2563EB' },
    { rotulo: 'Atenção / Críticos', qtd: criticos, cor: '#C51A1A' }
  ];

  const barraProporcaoHtml = total > 0
    ? seriesGeral
        .filter(s => s.qtd > 0)
        .map(s => `<span class="dash-geral-seg" style="width:${(s.qtd / total * 100).toFixed(2)}%;background:${s.cor}" title="${escapeHtml(s.rotulo)}: ${s.qtd}"></span>`)
        .join('')
    : '<span class="dash-geral-seg-vazio"></span>';

  const cardSituacao = `
    <section class="card dash-exec-card dash-geral-card" data-dash-modulo="geral-status">
      <header class="dash-exec-head">
        <div>
          <h3>Situação Geral do Sistema</h3>
          <p>Panorama consolidado de todos os módulos</p>
        </div>
        <span class="dash-exec-badge">${total} ${total === 1 ? 'registro' : 'registros'}</span>
      </header>

      <div class="dash-exec-corpo dash-geral-corpo">
        ${renderAnelExecutivoDashboard(seriesGeral, total, `${pctEmDia}%`, 'em dia', true)}
        <div class="dash-exec-legenda">
          ${seriesGeral.map(s => {
            const pct = total > 0 ? Math.round((s.qtd / total) * 100) : 0;
            return `
              <div class="dash-exec-linha">
                <span class="dash-exec-linha-esq">
                  <i class="dash-exec-dot" style="background:${s.cor}"></i>
                  <span>${escapeHtml(s.rotulo)}</span>
                </span>
                <span class="dash-exec-linha-direita">
                  <strong class="dash-exec-linha-val">${s.qtd}</strong>
                  <small class="dash-exec-linha-pct">${pct}%</small>
                </span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="dash-exec-rodape">
        <span class="dash-exec-kicker">Proporção geral das situações</span>
        <div class="dash-geral-barra-total" aria-hidden="true">${barraProporcaoHtml}</div>
      </div>
    </section>
  `;

  const linhasModulos = DASHBOARD_MODULOS.map(m => {
    const itensMod = exibidos.filter(i => i.modulo === m.id);
    const totalMod = itensMod.length;
    const okMod = itensMod.filter(i => classificarSituacaoGeralDashboard(i.status) === 'em_dia').length;
    const pctMod = totalMod > 0 ? Math.round((okMod / totalMod) * 100) : 0;
    const largura = okMod > 0 ? Math.max(8, pctMod) : 0;
    const textoResumo = totalMod > 0 ? `${okMod} de ${totalMod} em dia` : 'Sem registros';

    return `
      <button type="button" class="dash-geral-mod-row" onclick="alternarFiltroModuloDashboard(${argumentoJsHtml(m.id)})" title="Abrir gráfico detalhado de ${escapeHtml(m.nome)}">
        <span class="dash-geral-mod-nome">
          <i class="dash-exec-dot" style="background:${m.cor}"></i>
          <span>${escapeHtml(m.nome)}</span>
        </span>
        <div class="dash-exec-grupo-trilha">
          <div class="dash-exec-grupo-fill" style="width:${largura}%;background:${m.cor}"></div>
        </div>
        <span class="dash-geral-mod-nums">
          <strong>${escapeHtml(textoResumo)}</strong>
        </span>
      </button>
    `;
  }).join('');

  const cardModulos = `
    <section class="card dash-exec-card dash-geral-card" data-dash-modulo="geral-modulos">
      <header class="dash-exec-head">
        <div>
          <h3>Andamento por Módulo</h3>
          <p>Clique em um módulo para abrir o gráfico detalhado</p>
        </div>
        <span class="dash-exec-badge">${DASHBOARD_MODULOS.length} módulos</span>
      </header>

      <div class="dash-geral-mod-lista">
        ${linhasModulos}
      </div>
    </section>
  `;

  return cardSituacao + cardModulos;
}

function agruparProgressoDashboard(itens, ehDestaque, rotuloItem, corBarra = '#1351B4') {
  const mapa = new Map();
  itens.forEach(item => {
    const nome = item.grupo || 'Não informado';
    const atual = mapa.get(nome) || { nome, destaque: 0, total: 0 };
    atual.total += 1;
    if (ehDestaque(item)) atual.destaque += 1;
    mapa.set(nome, atual);
  });
  return [...mapa.values()]
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map(g => ({
      nome: g.nome,
      destaque: g.destaque,
      total: g.total,
      cor: corBarra,
      texto: `${g.destaque} de ${g.total} ${rotuloItem}`
    }));
}

function construirConfigCardModulo(moduloId, itensFiltrados, brutos) {
  const itens = itensFiltrados.filter(i => i.modulo === moduloId);
  const contar = (pred) => itens.filter(pred).length;

  if (moduloId === 'normativos') {
    const vigentes = contar(i => i.status === 'Vigente');
    const aVencer = contar(i => i.status === 'A vencer');
    const vencidos = contar(i => i.status === 'Vencido');
    const semNorm = contar(i => i.status === 'Sem normativo');

    const atencaoMapa = new Map();
    itens.filter(i => i.status !== 'Vigente').forEach(i => {
      atencaoMapa.set(i.grupo, (atencaoMapa.get(i.grupo) || 0) + 1);
    });
    const maxAtencao = Math.max(1, ...atencaoMapa.values());
    const grupos = [...atencaoMapa.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
      .map(([nome, qtd]) => ({
        nome,
        destaque: qtd,
        total: maxAtencao,
        cor: '#D97706',
        texto: `${qtd} ${qtd === 1 ? 'documento' : 'documentos'}`
      }));

    return {
      id: 'normativos',
      titulo: 'Situação dos documentos',
      subtitulo: 'Distribuição por prazo de validade',
      rota: 'normativos',
      textoBotao: 'Ver documentos',
      rotuloCentro: 'vigentes',
      principalQtd: vigentes,
      series: [
        { rotulo: 'Vigentes', qtd: vigentes, cor: '#168821' },
        { rotulo: 'A vencer', qtd: aVencer, cor: '#C57B00' },
        { rotulo: 'Vencidos', qtd: vencidos, cor: '#C51A1A' },
        { rotulo: 'Documentos sem normativos', qtd: semNorm, cor: '#64748B' }
      ],
      tituloRodape: 'Documentos que exigem atenção por unidade',
      grupos,
      textoVazio: 'Nenhuma unidade exige atenção.'
    };
  }

  if (moduloId === 'atas') {
    const concluidas = contar(i => i.status === 'Concluída');
    const emAndamento = contar(i => i.status === 'Em andamento');
    const idsComAta = new Set(brutos.listaAtas.map(a => a.reuniao?.id).filter(Boolean));
    const pendentes = dashboardFiltroStatus.size
      ? 0
      : brutos.listaReu.filter(r => !r.cancelada && !idsComAta.has(r.id)).length;

    const grupos = agruparProgressoDashboard(itens, i => i.status === 'Concluída', 'atas', '#1351B4');
    return {
      id: 'atas',
      titulo: 'Acompanhamento das Atas',
      subtitulo: 'Situação geral e conclusão por unidade',
      rota: 'minutas',
      textoBotao: 'Ver atas',
      rotuloCentro: 'concluídas',
      principalQtd: concluidas,
      series: [
        { rotulo: 'Concluídas', qtd: concluidas, cor: '#168821' },
        { rotulo: 'Em andamento', qtd: emAndamento, cor: '#C57B00' },
        { rotulo: 'Pendentes', qtd: pendentes, cor: '#2563EB' }
      ],
      tituloRodape: 'Acompanhamento por unidade',
      grupos,
      textoVazio: 'Nenhuma ata registrada ainda.'
    };
  }

  if (moduloId === 'tarefas') {
    const concluidas = contar(i => i.status === 'Concluída');
    const andamento = contar(i => i.status === 'Em andamento');
    const pendentes = contar(i => i.status === 'Pendente');
    const grupos = agruparProgressoDashboard(itens, i => i.status === 'Concluída', 'concluídas', '#059669');
    return {
      id: 'tarefas',
      titulo: 'Situação das Tarefas',
      subtitulo: 'Andamento das entregas por etapa',
      rota: 'tarefas',
      textoBotao: 'Ver tarefas',
      rotuloCentro: 'concluídas',
      principalQtd: concluidas,
      series: [
        { rotulo: 'Concluídas', qtd: concluidas, cor: '#168821' },
        { rotulo: 'Em andamento', qtd: andamento, cor: '#C57B00' },
        { rotulo: 'Pendentes', qtd: pendentes, cor: '#2563EB' }
      ],
      tituloRodape: 'Acompanhamento por responsável',
      grupos,
      textoVazio: 'Nenhuma tarefa cadastrada ainda.'
    };
  }

  if (moduloId === 'projetos') {
    const concluidos = contar(i => i.status === 'Concluído');
    const andamento = contar(i => i.status === 'Em andamento');
    const ativos = contar(i => i.status === 'Ativo');
    const pausados = contar(i => i.status === 'Pausado');
    const grupos = agruparProgressoDashboard(itens, i => i.status === 'Concluído', 'concluídos', '#D97706');
    return {
      id: 'projetos',
      titulo: 'Situação dos Projetos',
      subtitulo: 'Distribuição por estágio de execução',
      rota: 'projetos',
      textoBotao: 'Ver projetos',
      rotuloCentro: 'concluídos',
      principalQtd: concluidos,
      series: [
        { rotulo: 'Concluídos', qtd: concluidos, cor: '#168821' },
        { rotulo: 'Em andamento', qtd: andamento, cor: '#C57B00' },
        { rotulo: 'Ativos', qtd: ativos, cor: '#2563EB' },
        { rotulo: 'Pausados', qtd: pausados, cor: '#64748B' }
      ],
      tituloRodape: 'Acompanhamento por responsável',
      grupos,
      textoVazio: 'Nenhum projeto cadastrado ainda.'
    };
  }

  if (moduloId === 'reunioes') {
    const realizadas = contar(i => i.status === 'Realizada');
    const agendadas = contar(i => i.status === 'Agendada');
    const remarcadas = contar(i => i.status === 'Remarcada' || i.status === 'Reagendada');
    const canceladas = contar(i => i.status === 'Cancelada');
    const grupos = agruparProgressoDashboard(itens, i => i.status === 'Realizada', 'realizadas', '#0EA5E9');
    return {
      id: 'reunioes',
      titulo: 'Acompanhamento das Reuniões',
      subtitulo: 'Situação das pautas e agendas registradas',
      rota: 'reunioes',
      textoBotao: 'Ver reuniões',
      rotuloCentro: 'realizadas',
      principalQtd: realizadas,
      series: [
        { rotulo: 'Realizadas', qtd: realizadas, cor: '#168821' },
        { rotulo: 'Agendadas', qtd: agendadas, cor: '#2563EB' },
        { rotulo: 'Remarcadas', qtd: remarcadas, cor: '#C57B00' },
        { rotulo: 'Canceladas', qtd: canceladas, cor: '#C51A1A' }
      ],
      tituloRodape: 'Reuniões por unidade / colegiado',
      grupos,
      textoVazio: 'Nenhuma reunião registrada ainda.'
    };
  }

  if (moduloId === 'auditorias') {
    const implementadas = contar(i => i.status === 'Implementada');
    const emImpl = contar(i => i.status === 'Em implementação');
    const naoImpl = contar(i => i.status === 'Não implementada');
    const grupos = agruparProgressoDashboard(itens, i => i.status === 'Implementada', 'implementadas', '#1351B4');
    return {
      id: 'auditorias',
      titulo: 'Acompanhamento de Auditoria',
      subtitulo: 'Cumprimento das recomendações por unidade',
      rota: 'auditorias',
      textoBotao: 'Ver auditorias',
      rotuloCentro: 'implementadas',
      principalQtd: implementadas,
      series: [
        { rotulo: 'Implementadas', qtd: implementadas, cor: '#168821' },
        { rotulo: 'Em implementação', qtd: emImpl, cor: '#C57B00' },
        { rotulo: 'Não implementadas', qtd: naoImpl, cor: '#C51A1A' }
      ],
      tituloRodape: 'Acompanhamento por unidade responsável',
      grupos,
      textoVazio: 'Nenhuma recomendação cadastrada.'
    };
  }

  const producao = contar(i => i.status === 'Produção');
  const homologacao = contar(i => i.status === 'Homologação');
  const desenvolvimento = contar(i => i.status === 'Em desenvolvimento');
  const suspensos = contar(i => i.status === 'Suspenso' || i.status === 'Descontinuado');
  const grupos = agruparProgressoDashboard(itens, i => i.status === 'Produção', 'em produção', '#0891B2');
  return {
    id: 'inventario',
    titulo: 'Inventário de Software',
    subtitulo: 'Situação das soluções e sistemas cadastrados',
    rota: 'inventario',
    textoBotao: 'Ver inventário',
    rotuloCentro: 'em produção',
    principalQtd: producao,
    series: [
      { rotulo: 'Produção', qtd: producao, cor: '#168821' },
      { rotulo: 'Homologação', qtd: homologacao, cor: '#C57B00' },
      { rotulo: 'Em desenvolvimento', qtd: desenvolvimento, cor: '#2563EB' },
      { rotulo: 'Suspenso / Descontinuado', qtd: suspensos, cor: '#C51A1A' }
    ],
    tituloRodape: 'Soluções por unidade responsável',
    grupos,
    textoVazio: 'Nenhum software cadastrado ainda.'
  };
}

function renderDashboardUnificado() {
  const brutos = coletarDadosBrutosDashboard();
  const todos = coletarRegistrosDashboard();

  const filtradosPorModulo = dashboardFiltroModulos.size
    ? todos.filter(i => dashboardFiltroModulos.has(i.modulo))
    : todos;

  const statusDisponiveis = [...new Set(filtradosPorModulo.map(i => i.status).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  [...dashboardFiltroStatus].forEach(st => {
    if (!statusDisponiveis.includes(st)) dashboardFiltroStatus.delete(st);
  });

  const exibidos = filtradosPorModulo.filter(i => !dashboardFiltroStatus.size || dashboardFiltroStatus.has(i.status));
  const temFiltro = dashboardFiltroModulos.size > 0 || dashboardFiltroStatus.size > 0;
  const visaoGeralAtiva = dashboardFiltroModulos.size === 0;

  const cardsHtml = visaoGeralAtiva
    ? renderVisaoGeralSistemaDashboard(exibidos)
    : DASHBOARD_MODULOS
        .filter(m => dashboardFiltroModulos.has(m.id))
        .map(m => montarCardModuloExecutivo(construirConfigCardModulo(m.id, exibidos, brutos)))
        .join('');

  const gridClasse = !visaoGeralAtiva && dashboardFiltroModulos.size === 1
    ? 'dash-exec-grid is-single'
    : 'dash-exec-grid';

  const statusBtnTexto = dashboardFiltroStatus.size
    ? `Status (${dashboardFiltroStatus.size})`
    : 'Status';

  return `
    <div class="dash-unificado dash-unificado-topo">
      <section class="card dash-filtros-topo" role="region" aria-label="Filtros do painel">
        <div class="dash-barra-unica">
          <div class="dash-mod-pills" role="group" aria-label="Módulos">
            <button type="button" class="dash-mod-pill ${visaoGeralAtiva ? 'ativo' : ''}" onclick="selecionarVisaoGeralDashboard()">
              <span>Visão Geral</span>
              <small>${todos.length}</small>
            </button>
            ${DASHBOARD_MODULOS.map(m => {
              const ativo = dashboardFiltroModulos.has(m.id);
              const qtd = todos.filter(i => i.modulo === m.id).length;
              return `
                <button type="button" class="dash-mod-pill ${ativo ? 'ativo' : ''}" onclick="alternarFiltroModuloDashboard(${argumentoJsHtml(m.id)})" title="${escapeHtml(m.nome)}">
                  <span class="dash-check-cor" style="background:${m.cor}"></span>
                  <span>${escapeHtml(m.nomeCurto)}</span>
                  <small>${qtd}</small>
                </button>
              `;
            }).join('')}
          </div>

          <div class="dash-barra-acoes">
            <div class="dash-status-dropdown ${dashboardStatusMenuAberto ? 'aberto' : ''}">
              <button type="button" class="dash-status-trigger ${dashboardFiltroStatus.size ? 'ativo' : ''}" onclick="alternarMenuStatusDashboard()" aria-expanded="${dashboardStatusMenuAberto ? 'true' : 'false'}">
                <span>${escapeHtml(statusBtnTexto)}</span>
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true"><path d="M5 8l5 5 5-5"/></svg>
              </button>
              <div class="dash-status-menu">
                <div class="dash-status-menu-head">
                  <strong>Filtrar por status</strong>
                  ${dashboardFiltroStatus.size ? '<button type="button" class="dash-limpar-btn" onclick="dashboardFiltroStatus.clear();render();">Limpar</button>' : ''}
                </div>
                <div class="dash-status-menu-lista">
                  ${statusDisponiveis.length ? statusDisponiveis.map(st => {
                    const checked = dashboardFiltroStatus.has(st);
                    const qtd = filtradosPorModulo.filter(i => i.status === st).length;
                    const cor = corStatusDashboard(st);
                    return `
                      <label class="dash-check-item ${checked ? 'checked' : ''}">
                        <input type="checkbox" ${checked ? 'checked' : ''} onchange="alternarFiltroStatusDashboard(${argumentoJsHtml(st)})">
                        <span class="dash-check-cor" style="background:${cor}"></span>
                        <span class="dash-check-texto">${escapeHtml(st)}</span>
                        <small class="dash-check-qtd">${qtd}</small>
                      </label>
                    `;
                  }).join('') : '<p class="muted" style="margin:0;font-size:12px;">Sem status disponíveis.</p>'}
                </div>
              </div>
            </div>

            ${temFiltro ? '<button type="button" class="dash-limpar-btn" onclick="limparFiltrosDashboard()">Limpar</button>' : ''}
          </div>
        </div>
      </section>

      <div class="dash-principal dash-principal-visual">
        <div class="${gridClasse}">
          ${cardsHtml}
        </div>
      </div>
    </div>
  `;
}
