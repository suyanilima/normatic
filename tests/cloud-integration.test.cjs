const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {requestInterceptor}=require('jsdom');
const {open,wait}=require('./integracao.test.cjs');
const {setup,IDS}=require('./helpers/supabase-db.cjs');
const resources={interceptors:[requestInterceptor(request=>{
  const url=new URL(request.url);assert.equal(url.host,'plataforma.test');const file=url.pathname.slice(1);
  if(file==='js/cloud/config.js') return new Response('window.NORMATIC_SUPABASE_CONFIG={enabled:true,url:"http://mock.test",publishableKey:"public-test"}');
  if(file==='js/vendor/supabase.umd.js') return new Response('window.supabase={createClient:()=>window.__cloudClient};');
  return new Response(fs.readFileSync(path.join(__dirname,'..',file)),{headers:{'Content-Type':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':'application/javascript'}});
})]};
function set(w,selector,value){const field=w.document.querySelector(selector);assert.ok(field,selector);field.value=value;field.dispatchEvent(new w.Event('input',{bubbles:true}));}
(async()=>{
  const {db,asUser,snapshot,commit,commitCollection}=await setup();let current,fail=false;
  try {
    await asUser(IDS.admin);
    const client={auth:{mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:'aal2'}})},getSession:async()=>({data:{session:{}}}),onAuthStateChange:()=>{}},rpc:async(name,args)=>{
      if(fail)return {error:{message:'Falha de rede controlada'}};
      try{return {data:await(name==='normatic_snapshot'?snapshot():name==='normatic_commit_collection'?commitCollection(args.expected_revision,args.collection_name,args.collection):commit(args.expected_revision,args.collections))};}catch(error){return {error};}
    }};
    current=await open('index.html#reunioes',{'igov:documentos':[{id:'backup',nome:'Backup local intacto'}]}, {resources,beforeParse:w=>{w.__cloudClient=client;}});
    const {w,d}=current;
    w.go('cadastro-reuniao');w.abrirCadastroUnidade();set(w,'#unidade-nome','Equipe de teste');w.selecionarPeriodicidadeUnidade('Mensal');
    set(w,'#unidade-cargo-0','Gestor');set(w,'#unidade-membros-lista input[placeholder="Nome do membro"]','Pessoa de teste');
    await w.cadastrarUnidade();assert.equal((await snapshot()).collections.unidades.length,1);
    set(w,'#r-data','2099-12-01');set(w,'#r-horario','10:00');set(w,'#r-pauta','Pauta em banco');await w.cadastrarReuniao();
    let data=await snapshot();assert.equal(data.collections.reunioes.length,1);const meeting=data.collections.reunioes[0];
    w.abrirMinutaReuniao(meeting.id);set(w,'#minuta-reuniao-transcricao','Decisão registrada para a equipe.');w.iniciarRevisaoManualMinuta();
    await w.gerarMinutaReuniao();await w.concluirAta();
    assert.equal((await snapshot()).collections.atas[0].concluida,true);
    const safe=w.sanitizarHtmlMinuta('<img src=x onerror="alert(1)"><script>alert(1)</script><p onclick="alert(1)"><strong>Conteúdo válido</strong></p>');
    assert.equal(safe,'<p><strong>Conteúdo válido</strong></p>','HTML compartilhado não executa conteúdo ativo');
    w.go('novo-normativo');
    assert.equal(d.getElementById('normativos-frame'),null,'Normativos roda sem iframe na nuvem');
    assert.ok(d.getElementById('view-cadastro-normativo').classList.contains('active'),'Formulário nativo de cadastro de normativo fica ativo');
    w.selecionarModoCadastro('semNormativo');
    set(w,'#f-nome','Documento compartilhado');set(w,'#f-gestor-nome','Gestor');set(w,'#f-gestor-setor','STI');
    set(w,'#f-gestor-email','teste@example.test');set(w,'#f-gestor-whatsapp','68999999999');set(w,'#f-desc','Cadastro no PostgreSQL');
    await w.cadastrar();assert.equal((await snapshot()).collections.documentos[0].nome,'Documento compartilhado');
    assert.equal(JSON.parse(w.localStorage.getItem('igov:documentos'))[0].nome,'Backup local intacto');
    fail=true;
    w.editar((await snapshot()).collections.documentos[0].id);set(w,'#edit-nome','Não deve ser confirmado');await w.confirmarEdicao();
    assert.equal((await snapshot()).collections.documentos[0].nome,'Documento compartilhado');
    assert.ok(d.getElementById('edit-modal-overlay').classList.contains('open'),'Erro mantém a edição disponível');
    fail=false;w.fecharModalEditar();
    w.go('reunioes');w.editarReuniao(meeting.id);set(w,'#edit-r-pauta','Pauta revisada em banco');await w.confirmarEdicaoReuniao();
    assert.equal((await snapshot()).collections.reunioes[0].pauta,'Pauta revisada em banco');
    await w.excluirReuniao(meeting.id);await w.confirmarExclusaoReuniao();
    data=await snapshot();assert.equal(data.collections.reunioes.length,0);assert.equal(data.collections.atas.length,1,'Ata histórica sobrevive à exclusão da reunião, como antes');
    assert.deepEqual(current.errors.map(e=>e.message),[]);
    console.log('Interface em nuvem: sessão única, unidades, reuniões, atas, documentos e falhas de gravação verificados contra PostgreSQL local.');
  } finally {current?.dom.window.close();await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
