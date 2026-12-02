/* ===== DASHBOARD UNIFICADO POR MÓDULO (FILTROS NO TOPO + VISÃO GERAL + CARDS POR MÓDULO) ===== */

const DASHBOARD_MODULOS = [
  { id: 'normativos', nome: 'Normativos', cor: '#1351B4', rota: 'normativos' },
  { id: 'atas', nome: 'Atas', cor: '#16A34A', rota: 'minutas' },
  { id: 'tarefas', nome: 'Tarefas', cor: '#059669', rota: 'tarefas' },
  { id: 'projetos', nome: 'Projetos', cor: '#D97706', rota: 'projetos' },
  { id: 'reunioes', nome: 'Reuniões', cor: '#0EA5E9', rota: 'reunioes' },
  { id: 'auditorias', nome: 'Auditoria', cor: '#DC2626', rota: 'auditorias' },
  { id: 'inventario', nome: 'Inventário de Software', cor: '#0891B2', rota: 'inventario' }
];

const dashboardFiltroModulos = new Set();
const dashboardFiltroStatus = new Set();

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

function alternarFiltroStatusDashboard(status) {
  if (dashboardFiltroStatus.has(status)) dashboardFiltroStatus.delete(status);
  else dashboardFiltroStatus.add(status);
  render();
}

function limparFiltrosDashboard() {
  dashboardFiltroModulos.clear();
  dashboardFiltroStatus.clear();
  render();
}

function renderAnelExecutivoDashboard(series, total, valorCentro, rotuloPrincipal) {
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
    <div class="dash-exec-anel-box">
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

  const linhasHtml = config.series.map(s => {
    const clicavel = Boolean(s.acaoModulo);
    const tag = clicavel ? 'button' : 'div';
    const attrs = clicavel
      ? `type="button" class="dash-exec-linha is-clicavel" onclick="alternarFiltroModuloDashboard(${argumentoJsHtml(s.acaoModulo)})" title="Filtrar por ${escapeHtml(s.rotulo)}"`
      : 'class="dash-exec-linha"';
    return `
      <${tag} ${attrs}>
        <span class="dash-exec-linha-esq">
          <i class="dash-exec-dot" style="background:${s.cor}"></i>
          <span>${escapeHtml(s.rotulo)}</span>
        </span>
        <strong class="dash-exec-linha-val">${s.qtd}</strong>
      </${tag}>
    `;
  }).join('');

  const barrasHtml = config.grupos.length
    ? `<div class="dash-exec-grupos-lista ${config.grupos.length > 4 ? 'com-rolagem' : ''}">
        ${config.grupos.map(g => {
          const pct = g.total > 0 ? Math.round((g.destaque / g.total) * 100) : 0;
          const largura = g.destaque > 0 ? Math.max(8, pct) : 0;
          const clicavel = Boolean(g.acaoModulo);
          const tag = clicavel ? 'button' : 'div';
          const attrs = clicavel
            ? `type="button" class="dash-exec-grupo-row is-clicavel" onclick="alternarFiltroModuloDashboard(${argumentoJsHtml(g.acaoModulo)})" title="Ver gráfico de ${escapeHtml(g.nome)}"`
            : 'class="dash-exec-grupo-row"';
          return `
            <${tag} ${attrs}>
              <strong class="dash-exec-grupo-nome" title="${escapeHtml(g.nome)}">${escapeHtml(g.nome)}</strong>
              <div class="dash-exec-grupo-trilha">
                <div class="dash-exec-grupo-fill" style="width:${largura}%;background:${g.cor || '#1351B4'}"></div>
              </div>
              <span class="dash-exec-grupo-texto">${escapeHtml(g.texto)}</span>
            </${tag}>
          `;
        }).join('')}
      </div>`
    : `<div class="dash-exec-vazio-box">${escapeHtml(config.textoVazio)}</div>`;

  const acaoTopoHtml = config.rota
    ? `<button type="button" class="dash-exec-btn" onclick="go(${argumentoJsHtml(config.rota)})">${escapeHtml(config.textoBotao)}</button>`
    : (config.badgeTopo ? `<span class="dash-exec-badge">${escapeHtml(config.badgeTopo)}</span>` : '');

  return `
    <section class="card dash-exec-card" data-dash-modulo="${escapeHtml(config.id)}">
      <header class="dash-exec-head">
        <div>
          <h3>${escapeHtml(config.titulo)}</h3>
          <p>${escapeHtml(config.subtitulo)}</p>
        </div>
        ${acaoTopoHtml}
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

function construirCardsVisaoGeralDashboard(exibidos) {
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

  const gruposProgressoModulos = DASHBOARD_MODULOS.map(m => {
    const itensMod = exibidos.filter(i => i.modulo === m.id);
    const qtdOk = itensMod.filter(i => classificarSituacaoGeralDashboard(i.status) === 'em_dia').length;
    return {
      nome: m.nome,
      destaque: qtdOk,
      total: itensMod.length,
      cor: m.cor,
      acaoModulo: m.id,
      texto: `${qtdOk} de ${itensMod.length} em dia`
    };
  }).filter(g => g.total > 0);

  const cardSituacaoGeral = {
    id: 'geral-status',
    titulo: 'Situação Geral do Sistema',
    subtitulo: 'Panorama consolidado de todos os módulos',
    badgeTopo: `${exibidos.length} ${exibidos.length === 1 ? 'registro' : 'registros'}`,
    rotuloCentro: 'em dia',
    principalQtd: emDia,
    series: [
      { rotulo: 'Em dia / Concluídos', qtd: emDia, cor: '#168821' },
      { rotulo: 'Em andamento', qtd: andamento, cor: '#C57B00' },
      { rotulo: 'Pendentes / Agendados', qtd: pendentes, cor: '#2563EB' },
      { rotulo: 'Atenção / Críticos', qtd: criticos, cor: '#C51A1A' }
    ],
    tituloRodape: 'Conclusão por módulo (clique para filtrar)',
    grupos: gruposProgressoModulos,
    textoVazio: 'Nenhum registro encontrado com os filtros selecionados.'
  };

  const contagemModulos = DASHBOARD_MODULOS.map(m => ({
    ...m,
    qtd: exibidos.filter(i => i.modulo === m.id).length
  }));
  const maxMod = Math.max(1, ...contagemModulos.map(m => m.qtd));

  const cardDistribuicaoModulos = {
    id: 'geral-modulos',
    titulo: 'Distribuição por Módulo',
    subtitulo: 'Volume de registros por área do sistema',
    badgeTopo: `${DASHBOARD_MODULOS.length} módulos`,
    valorCentro: exibidos.length,
    rotuloCentro: exibidos.length === 1 ? 'registro' : 'registros',
    principalQtd: exibidos.length,
    series: contagemModulos.map(m => ({
      rotulo: m.nome,
      qtd: m.qtd,
      cor: m.cor,
      acaoModulo: m.id
    })),
    tituloRodape: 'Comparativo de volume por módulo',
    grupos: contagemModulos
      .filter(m => m.qtd > 0)
      .sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, 'pt-BR'))
      .map(m => ({
        nome: m.nome,
        destaque: m.qtd,
        total: maxMod,
        cor: m.cor,
        acaoModulo: m.id,
        texto: `${m.qtd} ${m.qtd === 1 ? 'item' : 'itens'}`
      })),
    textoVazio: 'Nenhum módulo com registros neste filtro.'
  };

  return [cardSituacaoGeral, cardDistribuicaoModulos];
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

  const configsCards = dashboardFiltroModulos.size
    ? DASHBOARD_MODULOS
        .filter(m => dashboardFiltroModulos.has(m.id))
        .map(m => construirConfigCardModulo(m.id, exibidos, brutos))
    : construirCardsVisaoGeralDashboard(exibidos);

  const gridClasse = configsCards.length === 1 ? 'dash-exec-grid is-single' : 'dash-exec-grid';

  return `
    <div class="dash-unificado dash-unificado-topo">
      <section class="card dash-filtros-topo" role="region" aria-label="Filtros do painel">
        <div class="dash-filtro-linha">
          <span class="dash-filtro-rotulo">Módulos</span>
          <div class="dash-chips-lista">
            ${DASHBOARD_MODULOS.map(m => {
              const checked = dashboardFiltroModulos.has(m.id);
              const qtd = todos.filter(i => i.modulo === m.id).length;
              return `
                <label class="dash-chip-check ${checked ? 'checked' : ''}">
                  <input type="checkbox" ${checked ? 'checked' : ''} onchange="alternarFiltroModuloDashboard(${argumentoJsHtml(m.id)})">
                  <span class="dash-check-cor" style="background:${m.cor}"></span>
                  <span>${escapeHtml(m.nome)}</span>
                  <small class="dash-check-qtd">${qtd}</small>
                </label>
              `;
            }).join('')}
          </div>
          ${temFiltro ? '<button type="button" class="dash-limpar-btn" onclick="limparFiltrosDashboard()">Limpar</button>' : ''}
        </div>

        <div class="dash-filtro-linha dash-filtro-linha-status">
          <span class="dash-filtro-rotulo">Status</span>
          <div class="dash-chips-lista">
            ${statusDisponiveis.length ? statusDisponiveis.map(st => {
              const checked = dashboardFiltroStatus.has(st);
              const qtd = filtradosPorModulo.filter(i => i.status === st).length;
              const cor = corStatusDashboard(st);
              return `
                <label class="dash-chip-check is-status ${checked ? 'checked' : ''}">
                  <input type="checkbox" ${checked ? 'checked' : ''} onchange="alternarFiltroStatusDashboard(${argumentoJsHtml(st)})">
                  <span class="dash-check-cor" style="background:${cor}"></span>
                  <span>${escapeHtml(st)}</span>
                  <small class="dash-check-qtd">${qtd}</small>
                </label>
              `;
            }).join('') : '<span class="muted" style="font-size:12px;">Sem status disponíveis.</span>'}
          </div>
        </div>
      </section>

      <div class="dash-principal dash-principal-visual">
        <div class="${gridClasse}">
          ${configsCards.map(montarCardModuloExecutivo).join('')}
        </div>
      </div>
    </div>
  `;
}
