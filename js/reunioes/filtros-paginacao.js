/* ===== FILTROS PAGINACAO ===== */

function obterReunioesFiltradas(){
  const busca = (document.getElementById('reuniao-busca')?.value || '').trim().toLowerCase();
  const tipo = document.getElementById('reuniao-filtro-tipo')?.value || '';
  const ano = document.getElementById('reuniao-filtro-ano')?.value || '';
  return [...reunioes]
    .filter(item => !tipo || item.frequencia === tipo)
    .filter(item => !ano || (item.data || '').slice(0,4) === ano)
    .filter(item => {
      if(!busca) return true;
      const texto = [item.numeroEventoSei, item.pauta, item.resumo, ...todosParticipantesReuniao(item)].join(' ').toLowerCase();
      return texto.includes(busca);
    })
    .sort((a,b) => `${b.data}T${b.horario}`.localeCompare(`${a.data}T${a.horario}`));
}

function popularFiltroAnoReunioes(){
  const seletor = document.getElementById('reuniao-filtro-ano');
  if(!seletor) return;
  const atual = seletor.value;
  const anos = [...new Set(reunioes.map(item => (item.data || '').slice(0,4)).filter(Boolean))].sort((a,b) => b.localeCompare(a));
  seletor.innerHTML = '<option value="">Todos</option>' + anos.map(ano => `<option value="${escapeHtml(ano)}">${escapeHtml(ano)}</option>`).join('');
  if(anos.includes(atual)) seletor.value = atual;
}

function filtrarReunioes(){
  paginaReunioes = 1;
  renderReunioes();
}

function limparFiltrosReunioes(){
  ['reuniao-busca','reuniao-filtro-tipo','reuniao-filtro-ano'].forEach(id=>{
    const campo=document.getElementById(id);
    if(campo) campo.value='';
  });
  filtrarReunioes();
}

function renderPaginacaoReunioes(totalItens){
  const elemento = document.getElementById('reunioes-paginacao');
  if(!elemento) return;
  const totalPaginas = Math.ceil(totalItens / itensPorPaginaReunioes);
  if(totalPaginas <= 1){ elemento.innerHTML = ''; return; }
  let html = `<button class="pagina-btn pagina-seta" type="button" onclick="mudarPaginaReunioes(-1)" ${paginaReunioes === 1 ? 'disabled' : ''} aria-label="Página anterior">Anterior</button>`;
  for(let pagina = 1; pagina <= totalPaginas; pagina++){
    html += `<button class="pagina-btn ${pagina === paginaReunioes ? 'active' : ''}" type="button" onclick="irParaPaginaReunioes(${pagina})">${pagina}</button>`;
  }
  html += `<button class="pagina-btn pagina-seta" type="button" onclick="mudarPaginaReunioes(1)" ${paginaReunioes === totalPaginas ? 'disabled' : ''} aria-label="Próxima página">Próximo</button>`;
  elemento.innerHTML = html;
}

function mudarPaginaReunioes(direcao){
  irParaPaginaReunioes(paginaReunioes + direcao);
}

function irParaPaginaReunioes(pagina){
  const totalPaginas = Math.ceil(obterReunioesFiltradas().length / itensPorPaginaReunioes);
  if(pagina < 1 || pagina > totalPaginas) return;
  paginaReunioes = pagina;
  renderReunioes();
  document.querySelector('.reunioes-lista-card')?.scrollIntoView({behavior:'smooth', block:'start'});
}

document.addEventListener('DOMContentLoaded',()=>{
  try{
    const quantidadeAtas=Number(localStorage.getItem('igov:atas-itens-pagina'));
    if([10,20,50].includes(quantidadeAtas)) itensPorPaginaAtas=quantidadeAtas;
  }catch(e){}
  const seletorAtas=document.getElementById('ata-itens-pagina');
  if(seletorAtas) seletorAtas.value=String(itensPorPaginaAtas);
});
