const MENU = [['dashboard', 'Visão geral'], ['projetos', 'Projetos'], ['tarefas', 'Tarefas'], ['agenda', 'Agenda'], ['responsaveis', 'Responsáveis']];
    const COLORS = [['green', 'Baixa'], ['blue', 'Média'], ['orange', 'Alta'], ['red', 'Urgente']];
    const PRIORITY_ORDER = {
        Urgente: 0, Alta: 1, 'Média': 2, Baixa: 3
    };
    const CONFIG = {
        projetos: {
            label: 'projeto', fields: [['nome', 'Nome', 'text', 1], ['objetivo', 'Descrição', 'textarea'], ['responsavel', 'Responsável', 'person'], ['prioridade', 'Prioridade', 'select', ['Baixa', 'Média', 'Alta', 'Urgente']], ['status', 'Status', 'select', ['Ativo', 'Em andamento', 'Pausado', 'Concluído']], ['prazo', 'Prazo', 'date']]
        },
        tarefas: {
            label: 'tarefa', fields: [['titulo', 'Título', 'text', 1], ['projeto_id', 'Projeto (opcional)', 'project'], ['responsavel', 'Responsável', 'person'], ['prioridade', 'Prioridade', 'select', ['Baixa', 'Média', 'Alta', 'Urgente']], ['status', 'Status', 'select', ['A fazer', 'Em andamento', 'Concluída']], ['prazo', 'Prazo', 'date'], ['enviar_convite', 'Receber lembretes por e-mail', 'select', ['Não', 'Sim']], ['observacoes', 'Observações', 'textarea']]
        },
        agenda: {
            label: 'compromisso', fields: [['titulo', 'Título', 'text', 1], ['data', 'Data', 'date', 1], ['hora', 'Início', 'time', 1], ['hora_fim', 'Fim', 'time'], ['responsavel', 'Responsável', 'person'], ['enviar_convite', 'Preferência de convite (envio indisponível nesta etapa)', 'select', ['Não', 'Sim']], ['observacoes', 'Observações', 'textarea']]
        },
        responsaveis: {
            label: 'responsável', fields: [['nome', 'Nome', 'text', 1], ['email', 'E-mail', 'email'], ['ativo', 'Ativo', 'select', ['Sim', 'Não']]]
        }
    };
    let DATA = {
        projetos: [], tarefas: [], agenda: [], responsaveis: []
    }, page = 'dashboard', editing = null, editTable = null, openProject = null, taskFilter = 'Todos', month = new Date().getMonth(), year = new Date().getFullYear();
    let paginaProjetos = 1;
    const PROJETOS_POR_PAGINA = 10;
    // Persistência substituível, sem serviços externos nesta etapa.
    const api = (fn, ...args) => FarolStorage.api(fn, ...args);
    function esc(x) {
        return String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function dt(x) { if (!x)
        return 'Sem prazo'; const a = String(x).slice(0, 10).split('-'); return a.length === 3 ? esc(`${a[2]}/${a[1]}/${a[0]}`) : esc(x); }
    function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    function notify(s) { const e = document.getElementById('notice'); e.textContent = s; e.style.display = 'block'; clearTimeout(window.noticeTimer); window.noticeTimer = setTimeout(() => e.style.display = 'none', 6000); }
    function done(t) { return t.status === 'Concluída'; }
    function taskStatus(t) { const v = String(t?.status || '').trim(); return v === 'Pendente' ? 'A fazer' : (v || 'A fazer'); }
    function projectOf(t) { return DATA.projetos.find(p => p.id === t.projeto_id || (!t.projeto_id && p.nome === t.projeto)); }
    function colorTag(t) { return ''; }
    function priority(t) { const name = t.prioridade || 'Média', c = COLORS.find(x => x[1] === name)?.[0] || 'blue'; return `<span class="tag ${c}">${esc(name)}</span>`; }
    async function refresh() { document.getElementById('busy').style.display = 'block'; try {
        DATA = await api('getData');
        render();
    }
    catch (e) {
        notify('Erro ao carregar: ' + (e.message || e));
    }
    finally {
        document.getElementById('busy').style.display = 'none';
    } }
    function go(p) { page = p; openProject = null; projetoDetalheId = null; render(); }
    function render() { document.getElementById('nav').innerHTML = MENU.map(([p, t]) => `<button class="${p === page ? 'active' : ''}" onclick="go(${argumentoJsHtml(p)})">${t}</button>`).join(''); document.getElementById('title').textContent = MENU.find(x => x[0] === page)?.[1] || page; document.getElementById('crumb').textContent = document.getElementById('title').textContent; document.getElementById('subtitle').textContent = ({ dashboard: 'Seu trabalho, em foco.', projetos: 'Do planejamento à entrega, cada projeto em foco.', tarefas: 'Organize prioridades. Faça acontecer.', agenda: 'Seu tempo e suas entregas, em sintonia.', responsaveis: 'As pessoas que fazem os projetos acontecerem.' })[page]; document.getElementById('add').textContent = ({ projetos: '+ Novo projeto', tarefas: '+ Nova tarefa', agenda: '+ Novo compromisso', responsaveis: '+ Novo responsável' })[page] || '+ Novo'; document.getElementById('add').style.display = page === 'dashboard' ? 'none' : ''; document.getElementById('content').innerHTML = ({ dashboard: dashboard, projetos: projects, tarefas: tasks, agenda: calendar, responsaveis: people })[page](); }
    function dashboard() { const pending = DATA.tarefas.filter(t => !done(t)), late = pending.filter(t => t.prazo && t.prazo < today()), names = [...new Set([...DATA.responsaveis.map(r => r.nome), ...DATA.tarefas.map(t => t.responsavel).filter(Boolean)])]; return `<div class="grid"><section class="card scroll-card"><h3>Responsáveis</h3><div class="card-scroll">${names.map(n => { const ts = DATA.tarefas.filter(t => t.responsavel === n), c = ts.filter(done).length; return `<div class="item dashboard-person"><div class="person-summary"><div class="person-copy"><b>${esc(n)}</b><p class="muted">${c} de ${ts.length} concluídas</p></div><button class="secondary" data-responsavel="${esc(n)}" onclick="showResponsibleTasks(this.dataset.responsavel)">Visualizar tarefas</button></div></div>`; }).join('') || '<div class="empty-state"><div class="empty-icon">♙</div><h3>Nenhum responsável</h3><p>Cadastre alguém para acompanhar as tarefas.</p></div>'}</div></section><section class="card scroll-card"><h3>Prioridades</h3><div class="card-scroll">${pending.slice().sort((a, b) => (PRIORITY_ORDER[a.prioridade] ?? 4) - (PRIORITY_ORDER[b.prioridade] ?? 4)).slice(0, 7).map(t => `<div class="item"><div><b>${esc(t.titulo)}</b><p class="muted">${esc(t.responsavel || 'Sem responsável')} · ${dt(t.prazo)}</p>${priority(t)}</div><button class="secondary" onclick="viewTask(${argumentoJsHtml(t.id)})">Visualizar</button></div>`).join('') || '<div class="empty-state"><div class="empty-icon">✓</div><h3>Nenhuma pendência</h3><p>Suas tarefas prioritárias aparecerão aqui.</p></div>'}</div></section></div>`; }
    function projectTaskRows(ts, prefix = 'subtar') { return `<div class="simple-list">${ts.map(t => `<div class="simple-task"><div class="simple-task-info"><b>${esc(t.titulo)}</b><div class="task-meta">${priority(t)}<span class="tag">${esc(taskStatus(t))}</span><span>${esc(t.responsavel || 'Sem responsável')}</span><span>${dt(t.prazo)}</span></div></div><div class="actions"><button type="button" class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml(prefix + '-' + t.id)})" aria-label="Ações">⋮</button><div class="actions-dropdown" id="acoes-${esc(prefix + '-' + t.id)}"><button type="button" onclick="viewTask(${argumentoJsHtml(t.id)})">Visualizar</button><button type="button" onclick="changeStatus(${argumentoJsHtml(t.id)},'${done(t) ? 'A fazer' : 'Concluída'}')">${done(t) ? 'Reabrir' : 'Concluir'}</button><button type="button" onclick="edit('tarefas',${argumentoJsHtml(t.id)})">Editar</button><div class="divider"></div><button type="button" class="del" onclick="removeRecord('tarefas',${argumentoJsHtml(t.id)})">Excluir</button></div></div></div>`).join('') || '<p class="muted">Nenhuma tarefa neste projeto.</p>'}</div>`; }
    function showResponsibleTasks(name) { ocultarAcoesCompromisso();
        const tasks = DATA.tarefas.filter(t => (t.responsavel || 'Não atribuído') === name);
        document.getElementById('detailsTitle').textContent = 'Tarefas de ' + name;
        document.getElementById('detailsBody').innerHTML = tasks.length ? projectTaskRows(tasks) : '<p class="muted">Nenhuma tarefa atribuída.</p>';
        document.getElementById('details').showModal();
    }
    function viewTask(id) { ocultarAcoesCompromisso(); const t = DATA.tarefas.find(x => x.id === id); if (!t)
        return; const p = projectOf(t); document.getElementById('detailsTitle').textContent = t.titulo; document.getElementById('detailsBody').innerHTML = `<p><b>Projeto:</b> ${esc(p?.nome || 'Sem projeto')}</p><p><b>Status:</b> ${esc(taskStatus(t))}</p><p><b>Prioridade:</b> ${priority(t)}</p><p><b>Responsável:</b> ${esc(t.responsavel || 'Não atribuído')}</p><p><b>Prazo:</b> ${dt(t.prazo)}</p><p><b>Observações:</b> ${esc(t.observacoes || 'Nenhuma')}</p>`; document.getElementById('details').showModal(); }
    let filtroProjetoBusca = '';
    let filtroProjetoStatus = '';
    let filtroProjetoPrioridade = '';
    let filtroProjetoResponsavel = '';
    function atualizarBuscaProjetos(valor) {
        const ativo = document.getElementById('proj-busca');
        const caret = ativo?.selectionStart;
        filtroProjetoBusca = valor;
        paginaProjetos = 1;
        render();
        const novo = document.getElementById('proj-busca');
        novo?.focus();
        if (caret != null) novo?.setSelectionRange?.(caret, caret);
    }
    function limparFiltrosProjetos() {
        filtroProjetoBusca = '';
        filtroProjetoStatus = '';
        filtroProjetoPrioridade = '';
        filtroProjetoResponsavel = '';
        paginaProjetos = 1;
        render();
    }
    function classeStatusProjeto(status) {
        const s = String(status || 'Ativo').toLocaleLowerCase('pt-BR');
        if (s.includes('conclu')) return 'status-verde';
        if (s.includes('andamento')) return 'status-ambar';
        if (s.includes('pausad')) return 'status-neutro';
        return 'status-azul';
    }
    let projectViewMode = 'lista';
    let projetoDetalheId = null;
    let projetoDetalheTaskMode = 'lista';
    let projetoDetalheTaskStatus = 'Todos';
    function definirModoProjetos(modo) {
        projectViewMode = modo === 'quadro' ? 'quadro' : 'lista';
        render();
    }
    function abrirDetalheProjeto(id) {
        if (!id || !DATA.projetos.some(x => x.id === id)) return;
        projetoDetalheId = id;
        projetoDetalheTaskStatus = 'Todos';
        if (typeof abaProjetos !== 'undefined') abaProjetos = 'visualizacao';
        render();
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
    }
    function fecharDetalheProjeto() {
        projetoDetalheId = null;
        render();
    }
    function definirModoTarefasProjeto(modo) {
        projetoDetalheTaskMode = modo === 'quadro' ? 'quadro' : 'lista';
        render();
    }
    function filtrarStatusTarefasProjeto(status) {
        projetoDetalheTaskStatus = status || 'Todos';
        render();
    }
    const savingProjectStatus = new Set();
    async function mudarStatusProjetoKanban(id, novoStatus) {
        if (savingProjectStatus.has(id)) return;
        const p = DATA.projetos.find(x => x.id === id);
        if (!p || (p.status || 'Ativo') === novoStatus) return;
        const statusAnterior = p.status || 'Ativo';
        savingProjectStatus.add(id);
        p.status = novoStatus;
        render();
        try {
            await api('saveRecord', 'projetos', { ...p, status: novoStatus });
            DATA = await api('getData');
            render();
            notify(`Projeto movido para "${novoStatus}".`);
        } catch (err) {
            p.status = statusAnterior;
            render();
            notify('Erro ao atualizar projeto: ' + (err?.message || err));
        } finally {
            savingProjectStatus.delete(id);
        }
    }
    function renderKanbanProjetos(lista) {
        const colunas = [
            { status: 'Ativo', titulo: 'Ativo', classe: 'col-pendente' },
            { status: 'Em andamento', titulo: 'Em andamento', classe: 'col-andamento' },
            { status: 'Concluído', titulo: 'Concluído', classe: 'col-concluida' },
            { status: 'Pausado', titulo: 'Pausado', classe: 'col-neutra' }
        ];
        const ordenar = arr => [...arr].sort((a, b) => {
            const diffPrio = (PRIORITY_ORDER[a?.prioridade || 'Média'] ?? 4) - (PRIORITY_ORDER[b?.prioridade || 'Média'] ?? 4);
            if (diffPrio !== 0) return diffPrio;
            const pa = a?.prazo || '9999-99-99';
            const pb = b?.prazo || '9999-99-99';
            return pa !== pb ? pa.localeCompare(pb) : String(a?.nome || '').localeCompare(String(b?.nome || ''), 'pt-BR');
        });
        return `<div class="tarefas-kanban-grid cols-4" data-kanban-modulo="projetos">${colunas.map(col => {
            const itens = ordenar(lista.filter(p => (p.status || 'Ativo') === col.status));
            return `
                <section class="tarefas-kanban-col ${col.classe}" ondragover="kanbanDragOver(event)" ondragleave="kanbanDragLeave(event)" ondrop="kanbanDrop(event,'projetos',${argumentoJsHtml(col.status)})">
                    <header class="tarefas-kanban-head">
                        <h4>${col.titulo}</h4>
                        <span class="tarefas-kanban-qtd">${itens.length}</span>
                    </header>
                    <div class="tarefas-kanban-body">
                        ${itens.length ? itens.map(p => {
                            const ts = DATA.tarefas.filter(t => projectOf(t)?.id === p.id);
                            const c = ts.filter(done).length;
                            const pct = ts.length ? Math.round((c / ts.length) * 100) : 0;
                            const prio = p.prioridade || 'Média';
                            const prioClasse = prio === 'Urgente' ? 'prio-urgente' : prio === 'Alta' ? 'prio-alta' : prio === 'Baixa' ? 'prio-baixa' : 'prio-media';
                            const st = p.status || 'Ativo';
                            const botoesEtapa = st === 'Ativo'
                                ? `<button type="button" class="tarefas-kbtn kbtn-andamento" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Em andamento')">Em andamento</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Concluído')">Concluir</button>`
                                : st === 'Em andamento'
                                    ? `<button type="button" class="tarefas-kbtn kbtn-neutro" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Pausado')">Pausar</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Concluído')">Concluir</button>`
                                    : st === 'Pausado'
                                        ? `<button type="button" class="tarefas-kbtn kbtn-andamento" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Em andamento')">Retomar</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Concluído')">Concluir</button>`
                                        : `<button type="button" class="tarefas-kbtn kbtn-pendente kbtn-full" onclick="event.stopPropagation();mudarStatusProjetoKanban(${argumentoJsHtml(p.id)},'Em andamento')">Reabrir</button>`;
                            return `
                                <article class="tarefas-kanban-card proj-card-clicavel ${st === 'Concluído' ? 'is-done' : ''}" draggable="true" ondragstart="kanbanDragStart(event,'projetos',${argumentoJsHtml(p.id)})" ondragend="kanbanDragEnd(event)" onclick="abrirDetalheProjeto(${argumentoJsHtml(p.id)})">
                                    <div class="tarefas-kanban-card-top">
                                        <strong>${esc(p.nome)}</strong>
                                        <button type="button" class="tarefas-kanban-edit-btn" onclick="event.stopPropagation();edit('projetos',${argumentoJsHtml(p.id)})" title="Editar projeto" aria-label="Editar projeto">
                                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                                        </button>
                                    </div>
                                    <div class="tarefas-kanban-card-sub">${esc(p.responsavel || 'Não atribuído')}${p.objetivo ? ` · ${esc(p.objetivo.length > 55 ? `${p.objetivo.slice(0, 52)}...` : p.objetivo)}` : ''}</div>
                                    <div class="kanban-progresso-mini">
                                        <div class="proj-progresso-trilha"><div class="proj-progresso-fill" style="width:${pct}%"></div></div>
                                        <span>${c}/${ts.length} tarefas</span>
                                    </div>
                                    <div class="tarefas-kanban-card-info">
                                        <span class="tarefas-kanban-prio ${prioClasse}">Prioridade ${esc(prio)}</span>
                                        <span class="tarefas-kanban-prazo">${p.prazo ? dt(p.prazo) : 'Sem prazo'}</span>
                                    </div>
                                    <div class="tarefas-kanban-card-actions">${botoesEtapa}</div>
                                </article>
                            `;
                        }).join('') : '<div class="tarefas-kanban-vazio">Nenhum projeto nesta etapa.</div>'}
                    </div>
                </section>
            `;
        }).join('')}</div>`;
    }
    function renderDetalheProjeto(p) {
        const podeEditar = typeof usuarioPodeEditar === 'function' ? usuarioPodeEditar() : true;
        const todasTarefas = ordenarTarefasPorPrioridade(DATA.tarefas.filter(t => projectOf(t)?.id === p.id));
        const qtdPendentes = todasTarefas.filter(t => taskStatus(t) === 'A fazer').length;
        const qtdAndamento = todasTarefas.filter(t => taskStatus(t) === 'Em andamento').length;
        const qtdConcluidas = todasTarefas.filter(done).length;
        const pct = todasTarefas.length ? Math.round((qtdConcluidas / todasTarefas.length) * 100) : 0;
        const tarefasFiltradas = projetoDetalheTaskStatus === 'Todos'
            ? todasTarefas
            : todasTarefas.filter(t => taskStatus(t) === projetoDetalheTaskStatus);
        const classeStatusTarefa = st => st === 'Concluída' ? 'status-verde' : st === 'Em andamento' ? 'status-ambar' : 'status-azul';
        const toggleModo = typeof renderToggleModoVisao === 'function'
            ? renderToggleModoVisao(projetoDetalheTaskMode, 'definirModoTarefasProjeto', 'Modo de exibição das tarefas do projeto')
            : '';

        const tabelaTarefasHtml = tarefasFiltradas.length
            ? `<div class="projetos-tabela-wrap">
                <table class="projetos-tabela tarefas-tabela-lista">
                    <thead>
                        <tr>
                            <th>Tarefa</th>
                            <th>Responsável</th>
                            <th>Prioridade</th>
                            <th>Status</th>
                            <th>Prazo</th>
                            <th class="proj-th-acoes" style="text-align:right">Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tarefasFiltradas.map(t => {
                            const st = taskStatus(t);
                            const stTxt = st === 'A fazer' ? 'Pendente' : st;
                            return `
                                <tr class="tarefa-entry ${done(t) ? 'is-done' : ''}">
                                    <td class="proj-col-nome">
                                        <strong>${esc(t.titulo)}</strong>
                                        ${t.observacoes ? `<small>${esc(t.observacoes)}</small>` : ''}
                                    </td>
                                    <td class="proj-col-resp">${esc(t.responsavel || 'Sem responsável')}</td>
                                    <td class="proj-col-prio">${priority(t)}</td>
                                    <td class="proj-col-status"><span class="dash-status-pill ${classeStatusTarefa(st)}">${esc(stTxt)}</span></td>
                                    <td class="proj-col-prazo">${t.prazo ? dt(t.prazo) : '—'}</td>
                                    <td class="proj-col-acoes">
                                        <div class="actions">
                                            <button type="button" class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml('projtar-' + t.id)})" aria-label="Ações">⋮</button>
                                            <div class="actions-dropdown" id="acoes-projtar-${esc(t.id)}">
                                                ${st !== 'Em andamento' ? `<button type="button" onclick="changeStatus(${argumentoJsHtml(t.id)},'Em andamento')">Em andamento</button>` : ''}
                                                <button type="button" onclick="changeStatus(${argumentoJsHtml(t.id)},'${done(t) ? 'A fazer' : 'Concluída'}')">${done(t) ? 'Reabrir' : 'Concluir'}</button>
                                                ${podeEditar ? `<button type="button" onclick="edit('tarefas',${argumentoJsHtml(t.id)})">Editar</button><div class="divider"></div><button type="button" class="del" onclick="removeRecord('tarefas',${argumentoJsHtml(t.id)})">Excluir</button>` : ''}
                                            </div>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>`
            : `<div class="tarefas-vazio">
                <h3>${todasTarefas.length ? 'Nenhuma tarefa neste status' : 'Nenhuma tarefa vinculada'}</h3>
                <p>${todasTarefas.length ? 'Altere o filtro acima para visualizar outras tarefas deste projeto.' : 'Cadastre a primeira tarefa para acompanhar o andamento deste projeto.'}</p>
                ${!todasTarefas.length && podeEditar ? `<button type="button" class="primary" onclick="newRecord('tarefas',{projeto_id:${argumentoJsHtml(p.id)}})">+ Nova tarefa</button>` : ''}
            </div>`;

        return `
            <div class="projetos-modulo projeto-detalhe-view" data-projeto-detalhe-id="${esc(p.id)}">
                <div class="projeto-detalhe-topo">
                    <button type="button" class="secondary projeto-voltar-btn" onclick="fecharDetalheProjeto()">← Voltar para Projetos</button>
                    ${podeEditar ? `
                        <div class="projeto-detalhe-topo-acoes">
                            <button type="button" class="secondary" onclick="edit('projetos',${argumentoJsHtml(p.id)})">Editar projeto</button>
                            <button type="button" class="primary" onclick="newRecord('tarefas',{projeto_id:${argumentoJsHtml(p.id)}})">+ Nova tarefa</button>
                        </div>
                    ` : ''}
                </div>

                <section class="card projeto-detalhe-resumo">
                    <div class="projeto-detalhe-head">
                        <div class="projeto-detalhe-titulo-wrap">
                            <h2>${esc(p.nome)}</h2>
                            <div class="projeto-detalhe-badges">
                                <span class="dash-status-pill ${classeStatusProjeto(p.status)}">${esc(p.status || 'Ativo')}</span>
                                ${priority(p)}
                            </div>
                        </div>
                    </div>
                    <p class="projeto-detalhe-objetivo">${esc(p.objetivo || 'Nenhuma descrição informada para este projeto.')}</p>
                    <div class="projeto-detalhe-meta">
                        <div class="projeto-detalhe-meta-item">
                            <span class="projeto-detalhe-meta-label">Responsável</span>
                            <strong>${esc(p.responsavel || 'Não atribuído')}</strong>
                        </div>
                        <div class="projeto-detalhe-meta-item">
                            <span class="projeto-detalhe-meta-label">Prazo</span>
                            <strong>${p.prazo ? dt(p.prazo) : 'Sem prazo definido'}</strong>
                        </div>
                        <div class="projeto-detalhe-meta-item projeto-detalhe-meta-progresso">
                            <span class="projeto-detalhe-meta-label">Progresso</span>
                            <div class="proj-progresso">
                                <div class="proj-progresso-trilha"><div class="proj-progresso-fill" style="width:${pct}%"></div></div>
                                <span>${qtdConcluidas} de ${todasTarefas.length} ${todasTarefas.length === 1 ? 'tarefa concluída' : 'tarefas concluídas'} (${pct}%)</span>
                            </div>
                        </div>
                    </div>
                </section>

                <section class="card projeto-detalhe-tarefas">
                    <div class="projeto-detalhe-tarefas-head">
                        <div>
                            <h3>Tarefas do projeto</h3>
                            <p class="muted">${todasTarefas.length} ${todasTarefas.length === 1 ? 'tarefa vinculada' : 'tarefas vinculadas'}</p>
                        </div>
                        <div class="projeto-detalhe-tarefas-controles">
                            ${toggleModo}
                        </div>
                    </div>
                    ${projetoDetalheTaskMode === 'lista' ? `
                        <div class="projeto-detalhe-status-bar">
                            <div class="tarefas-status-pills" role="tablist" aria-label="Filtrar tarefas do projeto por status">
                                ${[
                                    ['Todos', `Todas (${todasTarefas.length})`],
                                    ['A fazer', `Pendentes (${qtdPendentes})`],
                                    ['Em andamento', `Em andamento (${qtdAndamento})`],
                                    ['Concluída', `Concluídas (${qtdConcluidas})`]
                                ].map(([key, label]) => `<button type="button" class="${projetoDetalheTaskStatus === key ? 'active' : ''}" onclick="filtrarStatusTarefasProjeto(${argumentoJsHtml(key)})">${label}</button>`).join('')}
                            </div>
                        </div>
                        ${tabelaTarefasHtml}
                    ` : renderKanbanTarefas(todasTarefas)}
                </section>
            </div>
        `;
    }
    function projects() {
        if (projetoDetalheId) {
            const projetoAtual = DATA.projetos.find(x => x.id === projetoDetalheId);
            if (projetoAtual) return renderDetalheProjeto(projetoAtual);
            projetoDetalheId = null;
        }
        const termo = String(filtroProjetoBusca || '').trim().toLocaleLowerCase('pt-BR');
        const responsaveisUnicos = [...new Set(DATA.projetos.map(p => p.responsavel).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        const filtradosBase = DATA.projetos.filter(p => {
            const casaBusca = !termo || [p.nome, p.objetivo, p.responsavel].some(v => String(v || '').toLocaleLowerCase('pt-BR').includes(termo));
            const casaPrio = !filtroProjetoPrioridade || (p.prioridade || 'Média') === filtroProjetoPrioridade;
            const casaResp = !filtroProjetoResponsavel || (p.responsavel || '') === filtroProjetoResponsavel;
            return casaBusca && casaPrio && casaResp;
        });
        const filtrados = filtradosBase.filter(p => !filtroProjetoStatus || (p.status || 'Ativo') === filtroProjetoStatus);

        const totalPaginas = Math.max(1, Math.ceil(filtrados.length / PROJETOS_POR_PAGINA));
        paginaProjetos = Math.max(1, Math.min(paginaProjetos, totalPaginas));
        const inicio = (paginaProjetos - 1) * PROJETOS_POR_PAGINA;
        const projetosVisiveis = filtrados.slice(inicio, inicio + PROJETOS_POR_PAGINA);
        const exibindoDe = filtrados.length ? inicio + 1 : 0;
        const exibindoAte = Math.min(inicio + PROJETOS_POR_PAGINA, filtrados.length);
        const totalTexto = filtrados.length
            ? `Mostrando ${exibindoDe}–${exibindoAte} de ${filtrados.length} ${filtrados.length === 1 ? 'projeto' : 'projetos'}`
            : '0 projetos';

        const botoesPaginacao = totalPaginas > 1 ? `
            <div class="paginacao" role="navigation" aria-label="Paginação de projetos">
                <button type="button" class="pagina-btn pagina-seta" ${paginaProjetos <= 1 ? 'disabled' : ''} onclick="mudarPaginaProjetos(${paginaProjetos - 1})">Anterior</button>
                ${Array.from({ length: totalPaginas }, (_, i) => {
                    const num = i + 1;
                    return `<button type="button" class="pagina-btn ${paginaProjetos === num ? 'active' : ''}" onclick="mudarPaginaProjetos(${num})">${num}</button>`;
                }).join('')}
                <button type="button" class="pagina-btn pagina-seta" ${paginaProjetos >= totalPaginas ? 'disabled' : ''} onclick="mudarPaginaProjetos(${paginaProjetos + 1})">Próximo</button>
            </div>
        ` : '';

        return `
            <div class="projetos-modulo">
                ${projectViewMode === 'quadro'
                    ? renderKanbanProjetos(DATA.projetos)
                    : `<section class="card auditoria-filtros-card">
                    <div class="auditoria-filtros-grid">
                        <div class="auditoria-field">
                            <label for="proj-busca">Buscar</label>
                            <input id="proj-busca" type="search" maxlength="120" placeholder="Nome, descrição ou responsável..." value="${esc(filtroProjetoBusca)}" oninput="atualizarBuscaProjetos(this.value)">
                        </div>
                        <div class="auditoria-field">
                            <label for="proj-filtro-status">Status</label>
                            <select id="proj-filtro-status" onchange="filtroProjetoStatus=this.value;paginaProjetos=1;render()">
                                <option value="">Todos</option>
                                ${['Ativo', 'Em andamento', 'Pausado', 'Concluído'].map(st => `<option value="${st}" ${filtroProjetoStatus === st ? 'selected' : ''}>${st}</option>`).join('')}
                            </select>
                        </div>
                        <div class="auditoria-field">
                            <label for="proj-filtro-prioridade">Prioridade</label>
                            <select id="proj-filtro-prioridade" onchange="filtroProjetoPrioridade=this.value;paginaProjetos=1;render()">
                                <option value="">Todas</option>
                                ${['Urgente', 'Alta', 'Média', 'Baixa'].map(pr => `<option value="${pr}" ${filtroProjetoPrioridade === pr ? 'selected' : ''}>${pr}</option>`).join('')}
                            </select>
                        </div>
                        <div class="auditoria-field">
                            <label for="proj-filtro-responsavel">Responsável</label>
                            <select id="proj-filtro-responsavel" onchange="filtroProjetoResponsavel=this.value;paginaProjetos=1;render()">
                                <option value="">Todos os responsáveis</option>
                                ${responsaveisUnicos.map(r => `<option value="${esc(r)}" ${filtroProjetoResponsavel === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="auditoria-filtros-limpar">
                            <button type="button" class="secondary" onclick="limparFiltrosProjetos()">Limpar filtros</button>
                        </div>
                    </div>
                </section>

                <section class="card projetos-tabela-card">
                    <div class="projetos-tabela-topo">
                        <div>
                            <h3>Projetos cadastrados</h3>
                            <p class="muted">${totalTexto}</p>
                        </div>
                    </div>
                    ${projetosVisiveis.length ? `
                        <div class="projetos-tabela-wrap">
                            <table class="projetos-tabela">
                                <thead>
                                    <tr>
                                        <th>Projeto</th>
                                        <th>Responsável</th>
                                        <th>Prioridade</th>
                                        <th>Status</th>
                                        <th>Progresso</th>
                                        <th>Prazo</th>
                                        <th style="text-align:right">Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${projetosVisiveis.map(p => {
                                        const ts = DATA.tarefas.filter(t => projectOf(t)?.id === p.id);
                                        const c = ts.filter(done).length;
                                        const pct = ts.length ? Math.round((c / ts.length) * 100) : 0;
                                        const expandido = openProject === p.id;
                                        return `
                                            <tr class="project-entry proj-row-clicavel" onclick="abrirDetalheProjeto(${argumentoJsHtml(p.id)})">
                                                <td class="proj-col-nome">
                                                    <strong>${esc(p.nome)}</strong>
                                                    <small>${esc(p.objetivo || 'Sem descrição')}</small>
                                                </td>
                                                <td class="proj-col-resp">${esc(p.responsavel || 'Não atribuído')}</td>
                                                <td class="proj-col-prio">${priority(p)}</td>
                                                <td class="proj-col-status">
                                                    <span class="dash-status-pill ${classeStatusProjeto(p.status)}">${esc(p.status || 'Ativo')}</span>
                                                </td>
                                                <td class="proj-col-prog">
                                                    <div class="proj-progresso">
                                                        <div class="proj-progresso-trilha"><div class="proj-progresso-fill" style="width:${pct}%"></div></div>
                                                        <span>${c}/${ts.length} concluídas</span>
                                                    </div>
                                                </td>
                                                <td class="proj-col-prazo">${p.prazo ? dt(p.prazo) : '—'}</td>
                                                <td class="proj-col-acoes" onclick="event.stopPropagation()">
                                                    <div class="actions">
                                                        <button type="button" class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml('proj-' + p.id)})" aria-label="Ações">⋮</button>
                                                        <div class="actions-dropdown" id="acoes-proj-${esc(p.id)}">
                                                            <button type="button" onclick="abrirDetalheProjeto(${argumentoJsHtml(p.id)})">Abrir projeto (${ts.length})</button>
                                                            <button type="button" onclick="newRecord('tarefas',{projeto_id:${argumentoJsHtml(p.id)}})">Nova tarefa</button>
                                                            <button type="button" onclick="edit('projetos',${argumentoJsHtml(p.id)})">Editar</button>
                                                            <div class="divider"></div>
                                                            <button type="button" class="del" onclick="removeRecord('projetos',${argumentoJsHtml(p.id)})">Excluir</button>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                        ${totalPaginas > 1 ? `
                            <div class="paginacao-rodape">
                                <div class="paginacao-total-texto">Página ${paginaProjetos} de ${totalPaginas}</div>
                                ${botoesPaginacao}
                            </div>
                        ` : ''}
                    ` : `
                        <div class="tarefas-vazio">
                            <div class="tarefas-vazio-icone" aria-hidden="true">
                                <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                            </div>
                            <h3>Nenhum projeto encontrado</h3>
                            <p>${DATA.projetos.length ? 'Ajuste os filtros ou limpe a busca para visualizar os projetos.' : 'Crie seu primeiro projeto para organizar entregas e tarefas da equipe.'}</p>
                            <button type="button" class="primary" onclick="typeof trocarAbaProjetos==='function'?trocarAbaProjetos('cadastro'):newRecord('projetos')">+ Cadastrar projeto</button>
                        </div>
                    `}
                </section>`}
            </div>
        `;
    }
    function mudarPaginaProjetos(numero) {
        const total = Math.max(1, Math.ceil(DATA.projetos.length / PROJETOS_POR_PAGINA));
        paginaProjetos = Math.max(1, Math.min(numero, total));
        openProject = null;
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function renderTabelaTarefasModal(ts, textoVazio) {
      if (!ts.length) return `<div class="agenda-timeline-vazia"><p>${esc(textoVazio || 'Nenhuma tarefa vinculada.')}</p></div>`;
      const classeSt = st => st === 'Concluída' ? 'status-verde' : st === 'Em andamento' ? 'status-ambar' : 'status-azul';
      return `
        <div class="projetos-tabela-wrap">
          <table class="projetos-tabela">
            <thead>
              <tr>
                <th>Tarefa</th>
                <th>Prioridade</th>
                <th>Status</th>
                <th>Prazo</th>
                <th class="proj-th-acoes" style="text-align:right">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${ts.map(t => {
                const st = taskStatus(t);
                const stTxt = st === 'A fazer' ? 'Pendente' : st;
                return `
                  <tr>
                    <td class="proj-col-nome">
                      <strong>${esc(t.titulo)}</strong>
                      <small>${esc(t.responsavel || 'Sem responsável')}</small>
                    </td>
                    <td class="proj-col-prio">${priority(t)}</td>
                    <td class="proj-col-status"><span class="dash-status-pill ${classeSt(st)}">${esc(stTxt)}</span></td>
                    <td class="proj-col-prazo">${t.prazo ? dt(t.prazo) : '—'}</td>
                    <td class="proj-col-acoes">
                      <div class="modal-tarefas-acoes-mini">
                        <button type="button" class="secondary" onclick="changeStatus(${argumentoJsHtml(t.id)},'${done(t) ? 'A fazer' : 'Concluída'}').then(()=>atualizarModalTarefasVinculadas())">${done(t) ? 'Reabrir' : 'Concluir'}</button>
                        <button type="button" class="secondary" onclick="fecharModalDetalheLista();edit('tarefas',${argumentoJsHtml(t.id)})">Editar</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }
    let _modalTarefasContexto = null;
    function atualizarModalTarefasVinculadas() {
      if (!_modalTarefasContexto) return;
      if (_modalTarefasContexto.tipo === 'projeto') toggleProject(_modalTarefasContexto.id);
      else if (_modalTarefasContexto.tipo === 'pessoa') togglePerson(_modalTarefasContexto.id);
    }
    function toggleProject(id) {
      abrirDetalheProjeto(id);
    }
    let taskStatusFilter = 'Todos';
    let taskViewMode = 'lista';
    let taskPriorityFilter = 'Todas';
    let taskSearchQuery = '';
    function atualizarBuscaTarefas(valor) {
      const ativo = document.getElementById('taskSearchInput');
      const caret = ativo?.selectionStart;
      taskSearchQuery = valor;
      render();
      const novo = document.getElementById('taskSearchInput');
      novo?.focus();
      if (caret != null) novo?.setSelectionRange?.(caret, caret);
    }
    function definirModoTarefas(modo) {
      taskViewMode = modo === 'quadro' ? 'quadro' : 'lista';
      render();
    }
    function pesoPrioridadeTarefa(prioridade) {
      const p = String(prioridade || 'Média').trim();
      return PRIORITY_ORDER[p] ?? 4;
    }
    function ordenarTarefasPorPrioridade(lista) {
      return [...lista].sort((a, b) => {
        const diffPrio = pesoPrioridadeTarefa(a?.prioridade) - pesoPrioridadeTarefa(b?.prioridade);
        if (diffPrio !== 0) return diffPrio;
        const prazoA = a?.prazo || '9999-99-99';
        const prazoB = b?.prazo || '9999-99-99';
        if (prazoA !== prazoB) return prazoA.localeCompare(prazoB);
        return String(a?.titulo || '').localeCompare(String(b?.titulo || ''), 'pt-BR');
      });
    }
    function iniciaisPessoa(nome) {
      const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
      if (!partes.length) return '—';
      if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
      return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    }
    function renderKanbanTarefas(ts) {
      const colunas = [
        { status: 'A fazer', titulo: 'Pendente', classe: 'col-pendente' },
        { status: 'Em andamento', titulo: 'Em andamento', classe: 'col-andamento' },
        { status: 'Concluída', titulo: 'Concluída', classe: 'col-concluida' }
      ];
      const hoje = today();
      const iconeCal = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
      return `<div class="tarefas-kanban-grid">${colunas.map(col => {
        const itens = ordenarTarefasPorPrioridade(ts.filter(t => taskStatus(t) === col.status));
        return `
          <section class="tarefas-kanban-col ${col.classe}" ondragover="kanbanDragOver(event)" ondragleave="kanbanDragLeave(event)" ondrop="kanbanDrop(event,'tarefas',${argumentoJsHtml(col.status)})">
            <header class="tarefas-kanban-head">
              <h4>${col.titulo}</h4>
              <span class="tarefas-kanban-qtd">${itens.length}</span>
            </header>
            <div class="tarefas-kanban-body">
              ${itens.length ? itens.map(t => {
                const proj = projectOf(t);
                const st = taskStatus(t);
                const prio = t.prioridade || 'Média';
                const prioClasse = prio === 'Urgente' ? 'prio-urgente' : prio === 'Alta' ? 'prio-alta' : prio === 'Baixa' ? 'prio-baixa' : 'prio-media';
                const atrasada = Boolean(t.prazo && t.prazo < hoje && st !== 'Concluída');
                const respNome = t.responsavel || 'Sem responsável';
                const botoesEtapa = st === 'A fazer'
                  ? `<button type="button" class="tarefas-kbtn kbtn-andamento" onclick="changeStatus(${argumentoJsHtml(t.id)},'Em andamento')">Em andamento</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="changeStatus(${argumentoJsHtml(t.id)},'Concluída')">Concluir</button>`
                  : st === 'Em andamento'
                    ? `<button type="button" class="tarefas-kbtn kbtn-pendente" onclick="changeStatus(${argumentoJsHtml(t.id)},'A fazer')">Pendente</button><button type="button" class="tarefas-kbtn kbtn-concluir" onclick="changeStatus(${argumentoJsHtml(t.id)},'Concluída')">Concluir</button>`
                    : `<button type="button" class="tarefas-kbtn kbtn-pendente kbtn-full" onclick="changeStatus(${argumentoJsHtml(t.id)},'A fazer')">Reabrir</button>`;
                return `
                  <article class="tarefas-kanban-card ${st === 'Concluída' ? 'is-done' : ''}" draggable="true" ondragstart="kanbanDragStart(event,'tarefas',${argumentoJsHtml(t.id)})" ondragend="kanbanDragEnd(event)">
                    <div class="tarefas-kanban-card-tags">
                      <span class="tarefas-kanban-prio ${prioClasse}">${esc(prio)}</span>
                      ${proj?.nome ? `<span class="kanban-proj-tag" title="${esc(proj.nome)}">${esc(proj.nome)}</span>` : ''}
                    </div>
                    <div class="tarefas-kanban-card-top">
                      <strong>${esc(t.titulo)}</strong>
                      <button type="button" class="tarefas-kanban-edit-btn" onclick="edit('tarefas',${argumentoJsHtml(t.id)})" title="Editar tarefa" aria-label="Editar tarefa">
                        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/></svg>
                      </button>
                    </div>
                    <div class="tarefas-kanban-card-info">
                      <span class="kanban-resp-wrap" title="${esc(respNome)}"><span class="kanban-avatar" aria-hidden="true">${esc(iniciaisPessoa(t.responsavel))}</span><span>${esc(respNome)}</span></span>
                      <span class="tarefas-kanban-prazo ${atrasada ? 'is-late' : ''}">${t.prazo ? `${iconeCal} ${dt(t.prazo)}` : 'Sem prazo'}</span>
                    </div>
                    <div class="tarefas-kanban-card-actions">${botoesEtapa}</div>
                  </article>
                `;
              }).join('') : '<div class="tarefas-kanban-vazio">Arraste uma tarefa para cá</div>'}
            </div>
          </section>
        `;
      }).join('')}</div>`;
    }
    function tasks() {
      const projetos = ['Todos', 'Sem projeto', ...DATA.projetos.map(p => p.id)];
      const termo = String(taskSearchQuery || '').trim().toLocaleLowerCase('pt-BR');
      const filtradasBase = ordenarTarefasPorPrioridade(DATA.tarefas.filter(t => {
        const casaProjeto = taskFilter === 'Todos' || (taskFilter === 'Sem projeto' ? !projectOf(t) : projectOf(t)?.id === taskFilter);
        const casaPrioridade = taskPriorityFilter === 'Todas' || (t.prioridade || 'Média') === taskPriorityFilter;
        const projNome = projectOf(t)?.nome || '';
        const casaBusca = !termo || [t.titulo, t.responsavel, projNome, t.observacoes].some(v => String(v || '').toLocaleLowerCase('pt-BR').includes(termo));
        return casaProjeto && casaPrioridade && casaBusca;
      }));
      const ts = taskViewMode === 'lista'
        ? filtradasBase.filter(t => taskStatusFilter === 'Todos' || taskStatus(t) === taskStatusFilter)
        : filtradasBase;

      const barraEsquerda = taskViewMode === 'lista'
        ? `<div class="tarefas-status-pills" role="tablist" aria-label="Filtrar por status">${[['Todos', 'Todas'], ['A fazer', 'Pendentes'], ['Em andamento', 'Em andamento'], ['Concluída', 'Concluídas']].map(([key, label]) => `<button type="button" class="${taskStatusFilter === key ? 'active' : ''}" onclick="taskStatusFilter=${argumentoJsHtml(key)};render()">${label}</button>`).join('')}</div>`
        : `<span class="tarefas-quadro-legenda">Visualização em colunas por estágio de execução</span>`;

      const filtrosHtml = `
        <section class="card tarefas-filtros-card">
          <div class="tarefas-filtros-bar">
            <div class="tarefas-filtros-esquerda">${barraEsquerda}</div>
            <div class="tarefas-filtros-direita">
              <div class="tarefas-select-wrap">
                <select id="projectFilter" aria-label="Filtrar por projeto" onchange="taskFilter=this.value;render()">
                  ${projetos.map(n => `<option value="${esc(n)}" ${taskFilter === n ? 'selected' : ''}>${esc(n === 'Todos' ? 'Todos os projetos' : (DATA.projetos.find(p => p.id === n)?.nome || n))}</option>`).join('')}
                </select>
              </div>
              <div class="tarefas-select-wrap">
                <select id="taskPriorityFilter" aria-label="Filtrar por prioridade" onchange="taskPriorityFilter=this.value;render()">
                  <option value="Todas" ${taskPriorityFilter === 'Todas' ? 'selected' : ''}>Todas as prioridades</option>
                  ${['Urgente', 'Alta', 'Média', 'Baixa'].map(pr => `<option value="${pr}" ${taskPriorityFilter === pr ? 'selected' : ''}>${pr}</option>`).join('')}
                </select>
              </div>
              <div class="tarefas-busca-wrap">
                <input id="taskSearchInput" type="search" maxlength="100" placeholder="Buscar tarefa, projeto ou responsável..." value="${esc(taskSearchQuery)}" oninput="atualizarBuscaTarefas(this.value)">
              </div>
            </div>
          </div>
        </section>
      `;

      const classeStatusTarefa = st => st === 'Concluída' ? 'status-verde' : st === 'Em andamento' ? 'status-ambar' : 'status-azul';
      const tabelaTarefasHtml = ts.length
        ? `<div class="projetos-tabela-wrap">
            <table class="projetos-tabela tarefas-tabela-lista">
              <thead>
                <tr>
                  <th>Tarefa</th>
                  <th>Projeto</th>
                  <th>Responsável</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th>Prazo</th>
                  <th class="proj-th-acoes" style="text-align:right">Ações</th>
                </tr>
              </thead>
              <tbody>
                ${ts.map(t => {
                  const proj = projectOf(t);
                  const st = taskStatus(t);
                  const stExibicao = st === 'A fazer' ? 'Pendente' : st;
                  return `
                    <tr class="task-entry">
                      <td class="proj-col-nome">
                        <strong>${esc(t.titulo)}</strong>
                        ${t.observacoes ? `<small>${esc(t.observacoes)}</small>` : ''}
                      </td>
                      <td class="proj-col-resp">${esc(proj?.nome || 'Sem projeto')}</td>
                      <td class="proj-col-resp">${esc(t.responsavel || 'Sem responsável')}</td>
                      <td class="proj-col-prio">${priority(t)}</td>
                      <td class="proj-col-status"><span class="dash-status-pill ${classeStatusTarefa(st)}">${esc(stExibicao)}</span></td>
                      <td class="proj-col-prazo">${t.prazo ? dt(t.prazo) : '—'}</td>
                      <td class="proj-col-acoes">
                        <div class="actions">
                          <button type="button" class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml('tar-' + t.id)})" aria-label="Ações">⋮</button>
                          <div class="actions-dropdown" id="acoes-tar-${esc(t.id)}">
                            <button type="button" onclick="viewTask(${argumentoJsHtml(t.id)})">Visualizar</button>
                            ${st === 'A fazer' ? `<button type="button" onclick="changeStatus(${argumentoJsHtml(t.id)},'Em andamento')">Em andamento</button>` : ''}
                            <button type="button" onclick="changeStatus(${argumentoJsHtml(t.id)},'${done(t) ? 'A fazer' : 'Concluída'}')">${done(t) ? 'Reabrir' : 'Concluir'}</button>
                            <button type="button" onclick="edit('tarefas',${argumentoJsHtml(t.id)})">Editar</button>
                            <div class="divider"></div>
                            <button type="button" class="del" onclick="removeRecord('tarefas',${argumentoJsHtml(t.id)})">Excluir</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>`
        : `<div class="tarefas-vazio">
            <div class="tarefas-vazio-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m9 12 2 2 4-4"/></svg>
            </div>
            <h3>Nenhuma tarefa encontrada</h3>
            <p>Altere os filtros ou crie uma nova tarefa para distribuir as entregas da equipe.</p>
            <button type="button" class="primary" onclick="typeof trocarAbaTarefas==='function'?trocarAbaTarefas('cadastro'):newRecord('tarefas')">+ Criar primeira tarefa</button>
          </div>`;

      const corpoHtml = taskViewMode === 'quadro'
        ? renderKanbanTarefas(ordenarTarefasPorPrioridade(DATA.tarefas))
        : `<section class="card projetos-tabela-card">${tabelaTarefasHtml}</section>`;

      return `<div class="tarefas-modulo">${taskViewMode === 'quadro' ? '' : filtrosHtml}${corpoHtml}</div>`;
    }
    let openPerson = null;
    function togglePerson(id) {
      const p = DATA.responsaveis.find(x => x.id === id);
      if (!p) return;
      const ts = DATA.tarefas.filter(t => t.responsavel === p.nome);
      const concluidas = ts.filter(done).length;
      _modalTarefasContexto = { tipo: 'pessoa', id };
      if (typeof abrirModalDetalheLista === 'function') {
        abrirModalDetalheLista({
          titulo: `Tarefas de ${p.nome}`,
          subtitulo: `${concluidas} de ${ts.length} ${ts.length === 1 ? 'tarefa concluída' : 'tarefas concluídas'}`,
          corpoHtml: renderTabelaTarefasModal(ts, 'Nenhuma tarefa atribuída a este responsável.')
        });
      }
    }
    function people() {
      return `
        <section class="card projetos-tabela-card">
          <div class="projetos-tabela-topo">
            <div>
              <h3>Responsáveis</h3>
              <p class="muted">${DATA.responsaveis.length} ${DATA.responsaveis.length === 1 ? 'responsável cadastrado' : 'responsáveis cadastrados'}</p>
            </div>
          </div>
          ${DATA.responsaveis.length ? `
            <div class="projetos-tabela-wrap">
              <table class="projetos-tabela responsaveis-tabela">
                <thead>
                  <tr>
                    <th>Responsável</th>
                    <th>E-mail</th>
                    <th>Tarefas vinculadas</th>
                    <th class="proj-th-acoes" style="text-align:right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  ${DATA.responsaveis.map(p => {
                    const ts = DATA.tarefas.filter(t => t.responsavel === p.nome);
                    const c = ts.filter(done).length;
                    const expandido = openPerson === p.id;
                    return `
                      <tr class="person-entry ${expandido ? 'is-expanded' : ''}">
                        <td class="proj-col-nome"><strong>${esc(p.nome)}</strong></td>
                        <td class="proj-col-resp">${esc(p.email || 'Sem e-mail')}</td>
                        <td class="proj-col-resp">${ts.length} ${ts.length === 1 ? 'tarefa' : 'tarefas'} · ${c} ${c === 1 ? 'concluída' : 'concluídas'}</td>
                        <td class="proj-col-acoes">
                          <div class="actions">
                            <button type="button" class="actions-toggle" onclick="toggleAcoes(event,${argumentoJsHtml('resp-' + p.id)})" aria-label="Ações">⋮</button>
                            <div class="actions-dropdown" id="acoes-resp-${esc(p.id)}">
                              <button type="button" onclick="togglePerson(${argumentoJsHtml(p.id)})">${expandido ? 'Ocultar tarefas' : `Visualizar tarefas (${ts.length})`}</button>
                              <button type="button" onclick="edit('responsaveis',${argumentoJsHtml(p.id)})">Editar</button>
                              <div class="divider"></div>
                              <button type="button" class="del" onclick="removeRecord('responsaveis',${argumentoJsHtml(p.id)})">Excluir</button>
                            </div>
                          </div>
                        </td>
                      </tr>
                      ${expandido ? `
                        <tr class="projeto-tarefas-expandida">
                          <td colspan="4">
                            <div class="projeto-tarefas-box">
                              <div class="projeto-tarefas-box-head"><span>Tarefas de ${esc(p.nome)} (${ts.length})</span></div>
                              ${projectTaskRows(ts, 'resptar')}
                            </div>
                          </td>
                        </tr>
                      ` : ''}
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="tarefas-vazio"><div class="empty-icon">♙</div><h3>Uma equipe, muitas possibilidades</h3><p>Cadastre responsáveis para os projetos e tarefas.</p><button class="primary" onclick="newRecord(&quot;responsaveis&quot;)">+ Adicionar responsável</button></div>'}
        </section>
      `;
    }
    let selectedCalendarDay = today();
    let agendaViewMode = 'semana';
    function calendarEvents(date) { return [...DATA.agenda.filter(a => a.data === date).map(a => ({ n: 'agenda', id: a.id, title: a.titulo, at: a.hora || 'Compromisso', prio: 'Média', sub: a.responsavel || '' })), ...DATA.projetos.filter(p => p.prazo === date).map(p => ({ n: 'projetos', id: p.id, title: p.nome, at: 'Projeto', prio: p.prioridade || 'Média', sub: [p.responsavel, p.status].filter(Boolean).join(' · ') })), ...DATA.tarefas.filter(t => t.prazo === date).map(t => ({ n: 'tarefas', id: t.id, title: t.titulo, at: 'Tarefa', prio: t.prioridade || 'Média', sub: [projectOf(t)?.nome, t.responsavel, taskStatus(t) === 'A fazer' ? 'Pendente' : taskStatus(t)].filter(Boolean).join(' · ') }))]; }
    function calendarPriority(e) { return 'priority-' + (({ 'Baixa': 'low', 'Média': 'medium', 'Alta': 'high', 'Urgente': 'urgent' })[e.prio] || 'medium'); }
    function parseIsoAgenda(iso) {
      const [y, m, d] = String(iso || today()).slice(0, 10).split('-').map(Number);
      if (!y || !m || !d) return new Date();
      return new Date(y, m - 1, d);
    }
    function formatIsoAgenda(d) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    function definirModoAgenda(modo) {
      agendaViewMode = ['dia', 'semana', 'mes'].includes(modo) ? modo : 'semana';
      render();
    }
    function selectCalendarDay(date, abrirDia = false) {
      selectedCalendarDay = date;
      const dtObj = parseIsoAgenda(date);
      year = dtObj.getFullYear();
      month = dtObj.getMonth();
      if (abrirDia) agendaViewMode = 'dia';
      render();
    }
    function navegarPeriodoAgenda(direcao) {
      const base = parseIsoAgenda(selectedCalendarDay);
      if (agendaViewMode === 'dia') {
        base.setDate(base.getDate() + direcao);
        selectedCalendarDay = formatIsoAgenda(base);
        year = base.getFullYear();
        month = base.getMonth();
        render();
        return;
      }
      if (agendaViewMode === 'semana') {
        base.setDate(base.getDate() + (direcao * 7));
        selectedCalendarDay = formatIsoAgenda(base);
        year = base.getFullYear();
        month = base.getMonth();
        render();
        return;
      }
      changeMonth(direcao);
    }
    function formatarDataCurtaAgenda(iso) {
      const partes = String(iso || '').slice(0, 10).split('-').map(Number);
      if (partes.length !== 3 || partes.some(Number.isNaN)) return esc(iso);
      return `${String(partes[2]).padStart(2, '0')}/${String(partes[1]).padStart(2, '0')}`;
    }
    function rotuloTipoEventoAgenda(tipo) {
      if (tipo === 'reunioes') return 'Reunião';
      if (tipo === 'projetos') return 'Projeto';
      if (tipo === 'tarefas') return 'Tarefa';
      return 'Compromisso';
    }
    // As ações de edição e exclusão só aparecem ao visualizar compromissos da agenda.
    function ocultarAcoesCompromisso() {
        const editar = document.getElementById('detailsEdit');
        const excluir = document.getElementById('detailsDelete');
        editar.hidden = true;
        excluir.hidden = true;
        editar.onclick = null;
        excluir.onclick = null;
    }

    function configurarAcoesCompromisso(id) {
        const editar = document.getElementById('detailsEdit');
        const excluir = document.getElementById('detailsDelete');
        editar.hidden = false;
        excluir.hidden = false;
        editar.onclick = () => {
            document.getElementById('details').close();
            edit('agenda', id);
        };
        excluir.onclick = () => {
            document.getElementById('details').close();
            removeRecord('agenda', id);
        };
    }

    function viewCalendarRecord(n, id) { ocultarAcoesCompromisso(); const r = DATA[n]?.find(x => x.id === id); if (!r)
        return notify('Registro não encontrado'); if (n === 'tarefas')
        return viewTask(id); const fields = n === 'projetos' ? [['Descrição', r.objetivo], ['Responsável', r.responsavel], ['Prioridade', r.prioridade], ['Status', r.status], ['Prazo', dt(r.prazo)]] : [['Data', dt(r.data)], ['Horário', r.hora], ['Término', r.hora_fim], ['Responsável', r.responsavel], ['Observações', r.observacoes]]; document.getElementById('detailsTitle').textContent = r.nome || r.titulo || 'Detalhes'; document.getElementById('detailsBody').innerHTML = fields.map(([k, v]) => `<p><b>${k}:</b> ${esc(v || 'Não informado')}</p>`).join(''); if (n === 'agenda') configurarAcoesCompromisso(id); document.getElementById('details').showModal(); }
    function construirMiniMesAgenda(anoMes, indiceMes) {
      const first = new Date(anoMes, indiceMes, 1);
      const last = new Date(anoMes, indiceMes + 1, 0).getDate();
      const prefix = `${anoMes}-${String(indiceMes + 1).padStart(2, '0')}-`;
      const hojeStr = today();
      const eventosMes = [];
      let cells = '<div class="calendar-pad" aria-hidden="true"></div>'.repeat(first.getDay());
      for (let d = 1; d <= last; d++) {
        const date = `${prefix}${String(d).padStart(2, '0')}`;
        const events = calendarEvents(date);
        const selected = selectedCalendarDay === date;
        const isToday = date === hojeStr;
        events.forEach(ev => eventosMes.push({ ...ev, date }));
        const pontos = events.slice(0, 3).map(e => `<i class="agenda-mini-dot dot-${esc(e.n)}" aria-hidden="true"></i>`).join('');
        cells += `<div class="day ${selected ? 'calendar-selected' : ''} ${isToday ? 'calendar-today' : ''} ${events.length ? 'tem-eventos' : ''}" onclick="selectCalendarDay(${argumentoJsHtml(date)})">
          <button type="button" class="calendar-day-number" onclick="event.stopPropagation();selectCalendarDay(${argumentoJsHtml(date)})" aria-label="Visualizar dia ${d}" aria-pressed="${selected}" ${isToday ? 'aria-current="date"' : ''}>${d}</button>
          <span class="agenda-mini-dots">${pontos}</span>
        </div>`;
      }
      const trailing = (7 - (first.getDay() + last) % 7) % 7;
      cells += '<div class="calendar-pad" aria-hidden="true"></div>'.repeat(trailing);
      const rawLabel = first.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ');
      const titulo = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
      return { titulo, cells, eventosMes, first, last, prefix };
    }
    function renderVisaoPrincipalAgenda(mesAtual) {
      const hojeStr = today();
      const selDate = parseIsoAgenda(selectedCalendarDay);
      const diasSemanaCurtos = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

      if (agendaViewMode === 'dia') {
        const dataExtenso = selDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const titulo = dataExtenso.charAt(0).toUpperCase() + dataExtenso.slice(1);
        const eventosDia = calendarEvents(selectedCalendarDay);
        const corpo = eventosDia.length
          ? `<div class="agenda-dia-lista">${eventosDia.map(e => {
              const tipoNome = rotuloTipoEventoAgenda(e.n);
              const detalhe = e.n === 'reunioes' ? e.at : (e.sub || `Prioridade ${e.prio}`);
              return `
                <button type="button" class="agenda-item-row calendar-day-entry event-type-${esc(e.n)}" onclick="viewCalendarRecord(${argumentoJsHtml(e.n)},${argumentoJsHtml(e.id)})">
                  <span class="agenda-item-topo">
                    <span class="agenda-tipo-badge tipo-${esc(e.n)}">${esc(tipoNome)}</span>
                    <strong class="agenda-item-titulo">${esc(e.title)}</strong>
                  </span>
                  <span class="agenda-item-detalhe">${esc(detalhe)}</span>
                </button>
              `;
            }).join('')}</div>`
          : `<div class="agenda-timeline-vazia"><p>Nenhuma atividade registrada para ${dt(selectedCalendarDay)}.</p></div>`;
        return { titulo, corpo };
      }

      if (agendaViewMode === 'mes') {
        let celulas = '<div class="agenda-mes-pad" aria-hidden="true"></div>'.repeat(mesAtual.first.getDay());
        for (let d = 1; d <= mesAtual.last; d++) {
          const date = `${mesAtual.prefix}${String(d).padStart(2, '0')}`;
          const evs = calendarEvents(date);
          const isToday = date === hojeStr;
          const isSelected = date === selectedCalendarDay;
          const dow = (mesAtual.first.getDay() + d - 1) % 7;
          const fimSemana = dow === 0 || dow === 6;
          celulas += `
            <div class="agenda-mes-dia ${isToday ? 'is-hoje' : ''} ${isSelected ? 'is-selecionado' : ''} ${fimSemana ? 'is-fds' : ''}" onclick="if(!event.target.closest('button'))selectCalendarDay(${argumentoJsHtml(date)})">
              <button type="button" class="agenda-mes-num" onclick="selectCalendarDay(${argumentoJsHtml(date)})">${d}</button>
              <div class="agenda-mes-eventos">
                ${evs.slice(0, 3).map(e => {
                  const tipoNome = rotuloTipoEventoAgenda(e.n);
                  return `<button type="button" class="agenda-mes-pill event-type-${esc(e.n)}" onclick="viewCalendarRecord(${argumentoJsHtml(e.n)},${argumentoJsHtml(e.id)})" title="${esc(tipoNome)}: ${esc(e.title)}"><strong>${esc(tipoNome)}</strong> · ${esc(e.title)}</button>`;
                }).join('')}
                ${evs.length > 3 ? `<button type="button" class="agenda-mes-mais" onclick="selectCalendarDay(${argumentoJsHtml(date)},true)">+${evs.length - 3} mais</button>` : ''}
              </div>
            </div>
          `;
        }
        const trailing = (7 - (mesAtual.first.getDay() + mesAtual.last) % 7) % 7;
        celulas += '<div class="agenda-mes-pad" aria-hidden="true"></div>'.repeat(trailing);
        const corpo = `
          <div class="agenda-mes-grade">
            ${diasSemanaCurtos.map((nome, idx) => `<div class="agenda-mes-head ${idx === 0 || idx === 6 ? 'is-fds' : ''}">${nome}</div>`).join('')}
            ${celulas}
          </div>
        `;
        return { titulo: mesAtual.titulo, corpo };
      }

      // Modo Semana (padrão)
      const inicioSemana = new Date(selDate.getFullYear(), selDate.getMonth(), selDate.getDate() - selDate.getDay());
      const fimSemana = new Date(inicioSemana.getFullYear(), inicioSemana.getMonth(), inicioSemana.getDate() + 6);
      const mesIni = inicioSemana.toLocaleDateString('pt-BR', { month: 'long' });
      const mesFim = fimSemana.toLocaleDateString('pt-BR', { month: 'long' });
      const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
      const titulo = inicioSemana.getMonth() === fimSemana.getMonth()
        ? `${inicioSemana.getDate()} a ${fimSemana.getDate()} de ${cap(mesFim)} de ${fimSemana.getFullYear()}`
        : `${inicioSemana.getDate()} de ${cap(mesIni)} a ${fimSemana.getDate()} de ${cap(mesFim)} de ${fimSemana.getFullYear()}`;

      const colunas = Array.from({ length: 7 }, (_, i) => {
        const dia = new Date(inicioSemana.getFullYear(), inicioSemana.getMonth(), inicioSemana.getDate() + i);
        const iso = formatIsoAgenda(dia);
        const evs = calendarEvents(iso);
        const isToday = iso === hojeStr;
        const isSelected = iso === selectedCalendarDay;
        const fimSemana = i === 0 || i === 6;
        return `
          <div class="agenda-semana-col ${isToday ? 'is-hoje' : ''} ${isSelected ? 'is-selecionado' : ''} ${fimSemana ? 'is-fds' : ''}">
            <button type="button" class="agenda-semana-head" onclick="selectCalendarDay(${argumentoJsHtml(iso)})">
              <span>${diasSemanaCurtos[i]}</span>
              <strong>${dia.getDate()}</strong>
            </button>
            <div class="agenda-semana-body">
              ${evs.length ? evs.map(e => {
                const tipoNome = rotuloTipoEventoAgenda(e.n);
                const meta = e.n === 'reunioes' ? e.at : (e.sub || `Prioridade ${e.prio}`);
                return `
                  <button type="button" class="agenda-semana-card event-type-${esc(e.n)}" onclick="viewCalendarRecord(${argumentoJsHtml(e.n)},${argumentoJsHtml(e.id)})" title="${esc(tipoNome)}: ${esc(e.title)}">
                    <span class="agenda-tipo-badge tipo-${esc(e.n)}">${esc(tipoNome)}</span>
                    <strong class="agenda-semana-card-titulo">${esc(e.title)}</strong>
                    <span class="agenda-semana-card-meta">${esc(meta)}</span>
                  </button>
                `;
              }).join('') : '<div class="agenda-semana-vazio">—</div>'}
            </div>
          </div>
        `;
      }).join('');

      return { titulo, corpo: `<div class="agenda-semana-grid">${colunas}</div>` };
    }
    function calendar() {
      const mesAtual = construirMiniMesAgenda(year, month);
      const visaoPrincipal = renderVisaoPrincipalAgenda(mesAtual);
      const semanasCabecalho = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<div class="weekday">${x}</div>`).join('');

      const listaCompactaHtml = mesAtual.eventosMes.length
        ? mesAtual.eventosMes.map(e => {
            const tipoNome = rotuloTipoEventoAgenda(e.n);
            const hora = e.n === 'reunioes' && e.at ? ` · ${String(e.at).split('·')[0].trim()}` : '';
            return `
              <button type="button" class="agenda-compact-item event-type-${esc(e.n)}" onclick="selectCalendarDay(${argumentoJsHtml(e.date)});viewCalendarRecord(${argumentoJsHtml(e.n)},${argumentoJsHtml(e.id)})" title="${esc(tipoNome)}: ${esc(e.title)}">
                <span class="agenda-compact-topo">
                  <span class="agenda-tipo-badge tipo-${esc(e.n)}">${esc(tipoNome)}</span>
                  <small class="agenda-compact-data">${formatarDataCurtaAgenda(e.date)}${esc(hora)}</small>
                </span>
                <strong class="agenda-compact-titulo">${esc(e.title)}</strong>
              </button>
            `;
          }).join('')
        : '<div class="agenda-compact-vazio">Nenhum registro neste mês.</div>';

      return `
        <section class="card calendar-card agenda-moderna-card">
          <div class="calendar-shell agenda-shell-moderno">
            <div class="agenda-principal-col" role="region" aria-label="Visualização principal da agenda">
              <div class="agenda-principal-head">
                <div class="agenda-principal-nav">
                  <h3 class="agenda-periodo-titulo">${visaoPrincipal.titulo}</h3>
                  <div class="agenda-mini-nav-btns">
                    <button type="button" onclick="navegarPeriodoAgenda(-1)" aria-label="Período anterior" title="Anterior">‹</button>
                    <button type="button" class="agenda-btn-hoje" onclick="irHojeAgenda()">Hoje</button>
                    <button type="button" onclick="navegarPeriodoAgenda(1)" aria-label="Próximo período" title="Próximo">›</button>
                  </div>
                </div>
                <div class="agenda-modo-switch" role="group" aria-label="Modo de visualização da agenda">
                  <button type="button" class="${agendaViewMode === 'dia' ? 'active' : ''}" onclick="definirModoAgenda('dia')">Dia</button>
                  <button type="button" class="${agendaViewMode === 'semana' ? 'active' : ''}" onclick="definirModoAgenda('semana')">Semana</button>
                  <button type="button" class="${agendaViewMode === 'mes' ? 'active' : ''}" onclick="definirModoAgenda('mes')">Mês</button>
                </div>
              </div>
              <div id="agenda-filtros-slot"></div>
              <div class="agenda-principal-corpo" data-agenda-modo="${agendaViewMode}">
                ${visaoPrincipal.corpo}
              </div>
            </div>

            <div class="calendar-main calendar-side agenda-mini-col" role="region" aria-label="Mini calendário e lista do mês">
              <div class="calendar-toolbar agenda-mini-toolbar" aria-label="Navegação do mini calendário">
                <b aria-live="polite">${mesAtual.titulo}</b>
                <div class="agenda-mini-nav-btns">
                  <button type="button" onclick="changeMonth(-1)" aria-label="Mês anterior" title="Mês anterior">‹</button>
                  <button type="button" onclick="changeMonth(1)" aria-label="Próximo mês" title="Próximo mês">›</button>
                </div>
              </div>
              <div class="calendar agenda-mini-grid">
                ${semanasCabecalho}${mesAtual.cells}
              </div>

              <div class="agenda-mini-divisor"></div>

              <div class="agenda-compact-head">
                <h3>Dia ${dt(selectedCalendarDay)}</h3>
                <span class="agenda-compact-sub">Registros de ${mesAtual.titulo} (${mesAtual.eventosMes.length})</span>
              </div>
              <div class="agenda-compact-lista">
                ${listaCompactaHtml}
              </div>
            </div>
          </div>
        </section>
      `;
    }
    function irHojeAgenda() {
      const agora = new Date();
      month = agora.getMonth();
      year = agora.getFullYear();
      selectedCalendarDay = today();
      render();
    }
    function changeMonth(n) {
      month += n;
      if (month < 0) { month = 11; year--; }
      if (month > 11) { month = 0; year++; }
      const primeiro = new Date(year, month, 1);
      selectedCalendarDay = formatIsoAgenda(primeiro);
      render();
    }
    function newRecord(n, defaults = {}) { openEditor(n || page, { prioridade: 'Média', ...(n === 'tarefas' || page === 'tarefas' ? { status: 'A fazer' } : {}), ...defaults }); }
    function edit(n, id) { const item = DATA[n].find(x => x.id === id); if (!item)
        return notify('Registro não encontrado'); openEditor(n, item); }
    // Monta datas independentes para uma reunião com horários diferentes.
    function atualizarModoAgenda() {
        const varias = document.querySelector('input[name="modo_agenda"]:checked')?.value === 'varias';
        const grupo = document.getElementById('agendaDatasMultiplas');
        if (!grupo) return;
        grupo.hidden = !varias;
        for (const nome of ['data', 'hora', 'hora_fim']) {
            const campo = document.querySelector(`#fields [name="${nome}"]`);
            if (campo) {
                campo.closest('div').hidden = varias;
                campo.disabled = varias;
                campo.required = !varias && nome !== 'hora_fim';
            }
        }
        grupo.querySelectorAll('input').forEach(campo => { campo.disabled = !varias; campo.required = varias; });
    }
    function adicionarDataAgenda(data = '', inicio = '09:00', fim = '10:00') {
        const lista = document.getElementById('agendaListaDatas');
        if (!lista) return;
        const linha = document.createElement('div');
        linha.className = 'agenda-data-linha';
        linha.innerHTML = `<div><label>Data</label><input type="date" class="agenda-data" required></div>
            <div><label>Início</label><input type="time" class="agenda-inicio" required></div>
            <div><label>Término</label><input type="time" class="agenda-fim" required></div>
            <button type="button" class="secondary" onclick="this.closest('.agenda-data-linha').remove()">Remover</button>`;
        linha.querySelector('.agenda-data').value = data;
        linha.querySelector('.agenda-inicio').value = inicio;
        linha.querySelector('.agenda-fim').value = fim;
        lista.appendChild(linha);
        atualizarModoAgenda();
    }
    function prepararMultiplasDatasAgenda() {
        const fields = document.getElementById('fields');
        fields.insertAdjacentHTML('beforeend', `<div class="agenda-modo">
            <strong>Agendamento</strong><div class="agenda-modo-opcoes">
            <label><input type="radio" name="modo_agenda" value="unica" checked onchange="atualizarModoAgenda()"> Uma data</label>
            <label><input type="radio" name="modo_agenda" value="varias" onchange="atualizarModoAgenda()"> Várias datas</label>
            </div></div><div id="agendaDatasMultiplas" class="agenda-datas" hidden>
            <strong>Datas e horários personalizados</strong><div id="agendaListaDatas"></div>
            <button type="button" class="secondary" onclick="adicionarDataAgenda()">+ Adicionar outra data</button></div>`);
        const data = fields.querySelector('[name="data"]')?.value || '';
        const inicio = fields.querySelector('[name="hora"]')?.value || '09:00';
        const fim = fields.querySelector('[name="hora_fim"]')?.value || '10:00';
        adicionarDataAgenda(data, inicio, fim);
        adicionarDataAgenda('', inicio, fim);
        atualizarModoAgenda();
    }
    function openEditor(n, r) { editTable = n; editing = r.id || null; const cfg = CONFIG[n]; if (!cfg)
        return notify('Módulo inválido'); document.getElementById('modalTitle').textContent = (editing ? 'Editar ' : 'Novo ') + cfg.label; document.getElementById('fields').innerHTML = cfg.fields.map(([key, title, type, opts]) => { const v = r[key] ?? '', sel = (choices) => `<select name="${key}"><option value="">Selecione</option>${choices.map(([id, name]) => `<option value="${esc(id)}" ${String(v) === String(id) ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>`; let field; if (type === 'textarea')
        field = `<textarea name="${key}" rows="3">${esc(v)}</textarea>`;
    else if (type === 'select')
        field = sel(opts.map(x => [x, x]));
    else if (type === 'colors')
        field = sel(COLORS);
    else if (type === 'project')
        field = sel(DATA.projetos.map(p => [p.id, p.nome]));
    else if (type === 'person')
        field = sel(DATA.responsaveis.filter(p => p.ativo !== 'Não' || p.nome === v).map(p => [p.nome, p.nome]));
    else
        field = `<input name="${key}" type="${type}" value="${esc(v)}" ${opts === 1 ? 'required' : ''}>`; return `<div class="${type === 'textarea' ? 'wide' : ''}"><label>${title}</label>${field}</div>`; }).join(''); if (n === 'agenda' && !editing) prepararMultiplasDatasAgenda(); document.getElementById('modal').showModal(); }
    // Atualiza a interface antes da confirmação do servidor.
    document.getElementById('editor').addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = e.target.querySelector('[type=submit]');
      if (button.disabled) return;
      button.disabled = true;

      const table = editTable;
      const original = editing ? DATA[table].find(x => x.id === editing) : null;
      const previous = original ? { ...original } : null;
      const form = Object.fromEntries(new FormData(e.target).entries());
      const variasDatas = table === 'agenda' && !editing && form.modo_agenda === 'varias';
      delete form.modo_agenda;
      if (editing) form.id = editing;

      if (variasDatas) {
        const linhas = [...document.querySelectorAll('#agendaListaDatas .agenda-data-linha')];
        const datas = linhas.map(linha => ({
          data: linha.querySelector('.agenda-data').value,
          hora: linha.querySelector('.agenda-inicio').value,
          hora_fim: linha.querySelector('.agenda-fim').value
        }));
        const chaves = datas.map(d => d.data + '|' + d.hora);
        if (!datas.length || datas.some(d => !d.data || !d.hora || !d.hora_fim || d.hora_fim <= d.hora)
            || new Set(chaves).size !== chaves.length) {
          button.disabled = false;
          return notify('Preencha as datas e os horários corretamente, sem datas e inícios duplicados.');
        }
        // Exibe imediatamente os compromissos, sem esperar cada gravação.
        const temporarios = datas.map((data, i) => ({
          ...form, ...data,
          id: `temporario-lote-${Date.now()}-${i}`
        }));
        DATA.agenda.push(...temporarios);
        document.getElementById('modal').close();
        render();
        notify(`Salvando ${datas.length} compromisso(s)...`);

        try {
        // Grava o lote inteiro em uma operação do adaptador.
          const resultado = await api('saveAgendaEmLote', form, datas);
          const ids = new Set(temporarios.map(item => item.id));
          DATA.agenda = DATA.agenda.filter(item => !ids.has(item.id));
          DATA.agenda.push(...resultado.records);
          render();
          const avisos = resultado.avisos || [];
          notify(`${resultado.records.length} compromisso(s) salvo(s).` +
            (avisos.length ? ' Avisos do Google Agenda: ' + avisos.join('; ') : ''));
        } catch (erro) {
          const ids = new Set(temporarios.map(item => item.id));
          DATA.agenda = DATA.agenda.filter(item => !ids.has(item.id));
          // Se houve falha após a gravação, recarrega os dados para evitar duplicações.
          try {
            DATA = await api('getData');
          } catch (_) {
            // Mantém a interface utilizável mesmo se a atualização falhar.
          }
          render();
          notify('Não foi possível confirmar o lote. Confira a agenda antes de tentar novamente: ' +
            (erro.message || erro));
        } finally {
          button.disabled = false;
        }
        return;
      }

      const temporaryId = editing || `temporario-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const optimistic = { ...(original || {}), ...form, id: temporaryId };
      const index = DATA[table].findIndex(x => x.id === temporaryId);

      if (index >= 0) DATA[table][index] = optimistic;
      else DATA[table].push(optimistic);

      document.getElementById('modal').close();
      render();

      try {
        await api('saveRecord', table, form);
        DATA = await api('getData');
        render();
        notify('Registro salvo neste navegador');
      } catch (err) {
        const position = DATA[table].findIndex(x => x.id === temporaryId);
        if (previous) {
          if (position >= 0) DATA[table][position] = previous;
          else DATA[table].push(previous);
        } else if (position >= 0) {
          DATA[table].splice(position, 1);
        }
        render();
        notify('Erro ao salvar; alteração desfeita: ' + (err.message || err));
        openEditor(table, form);
      } finally {
        button.disabled = false;
      }
    });

    const savingStatus = new Set();
    async function changeStatus(id, status) { if (savingStatus.has(id))
        return; const t = DATA.tarefas.find(x => x.id === id); if (!t)
        return; const old = t.status; savingStatus.add(id); t.status = status; render(); if (document.getElementById('details').open)
        document.getElementById('details').close(); try {
        const result = await api('setTaskStatus', id, status);
        notify(result.calendar?.status === 'erro' ? 'Status salvo, mas Google Agenda falhou: ' + result.calendar.message : status === 'Concluída' ? 'Tarefa concluída' : 'Status atualizado');
    }
    catch (e) {
        t.status = old;
        render();
        notify('Erro ao salvar; alteração desfeita: ' + (e.message || e));
    }
    finally {
        savingStatus.delete(id);
    } }
    const deletingRecords = new Set();

    async function removeRecord(n, id) {
      if (deletingRecords.has(`${n}:${id}`)) return;
      const index = DATA[n].findIndex(x => x.id === id);
      if (index < 0) return;

      const removed = DATA[n][index];
      const nomesTipo = { projetos: 'projeto', tarefas: 'tarefa', responsaveis: 'responsável', agenda: 'compromisso' };
      const rotulo = nomesTipo[n] || 'registro';
      const nomeItem = removed?.titulo || removed?.nome || '';
      const confirmado = typeof pedirConfirmacaoExclusao === 'function'
        ? await pedirConfirmacaoExclusao({
            titulo: `Excluir ${rotulo}?`,
            mensagem: nomeItem
              ? `Tem certeza que deseja excluir ${n === 'tarefas' ? 'a' : 'o'} ${rotulo} "${nomeItem}"? Essa ação não pode ser desfeita.`
              : `Tem certeza que deseja excluir este ${rotulo}? Essa ação não pode ser desfeita.`,
            textoBotao: 'Excluir'
          })
        : confirm('Excluir este registro?');
      if (!confirmado) return;

      const idxAtual = DATA[n].findIndex(x => x.id === id);
      if (idxAtual < 0) return;
      const key = `${n}:${id}`;
      deletingRecords.add(key);
      DATA[n].splice(idxAtual, 1);
      if (n === 'projetos' && projetoDetalheId === id) projetoDetalheId = null;
      render();

      try {
        await api('deleteRecord', n, id);
        notify('Registro excluído');
      } catch (e) {
        DATA[n].splice(Math.min(idxAtual, DATA[n].length), 0, removed);
        render();
        notify('Erro ao excluir; registro restaurado: ' + (e.message || e));
      } finally {
        deletingRecords.delete(key);
      }
    }

    refresh();
