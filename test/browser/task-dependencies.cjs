// Only the public fictitious demo is used. No production APIs or real users.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:4173';
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});try{
 for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>{const u=new URL(r.request().url());return u.origin===base&&!u.pathname.startsWith('/api/')?r.continue():r.abort()});
 await page.goto(base+'/previa-2027/');
 const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
 await nav.getByRole('button',{name:'Kanban',exact:true}).click();
 const toggle=page.getByRole('button',{name:'Ver dependências e gargalos do Kanban'});
 const panel=page.getByRole('region',{name:'Dependências e gargalos do Kanban'});
 await toggle.click();await panel.getByText(/Nenhuma dependência aberta/).waitFor();
 async function block(id,dependency,reason){
  await page.locator('[data-task-id="'+id+'"]').getByRole('button',{name:'Bloquear',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.locator('select').first().selectOption('dependency');
  await dialog.getByLabel('O que impede o avanço?').fill(reason);
  await dialog.locator('select').nth(1).selectOption(dependency);
  await dialog.getByRole('button',{name:'Bloquear avanço'}).click();
  await dialog.waitFor({state:'hidden'});
 }
 await block('teste-sensor','chassi','Precisa concluir a comparação antes de testar.');
 await block('inventario','teste-sensor','A seleção das peças depende da leitura do sensor.');
 await panel.getByRole('heading',{name:'Comparar duas montagens do chassi',exact:true}).waitFor();
 const card=panel.locator('.ng-dependency-card').filter({has:page.getByRole('heading',{name:'Comparar duas montagens do chassi',exact:true})});
 await card.getByText('1 direta(s) · 1 indireta(s)',{exact:true}).waitFor();
 await card.getByText('Ver 2 tarefa(s) afetada(s)',{exact:true}).click();
 await card.getByRole('button',{name:'Validar a leitura do sensor de cor'}).waitFor();
 await card.getByRole('button',{name:'Separar peças para os próximos testes'}).waitFor();
 await page.screenshot({path:'/tmp/ng-dependency-dark-'+width+'.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.getByRole('button',{name:'Ativar modo claro'}).click();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.screenshot({path:'/tmp/ng-dependency-light-'+width+'.png',fullPage:true});
 await card.getByRole('button',{name:'Abrir tarefa',exact:true}).click();
 assert.equal(await page.locator('[data-task-id]').count(),1);
 assert.equal(await page.locator('[data-task-id]').getAttribute('data-task-id'),'chassi');
 await page.locator('[data-task-id="chassi"]').getByTitle('Aprovar tarefa').click();
 await page.locator('[data-task-id="chassi"][data-task-status="done"]').waitFor();
 await page.getByRole('button',{name:'Ver quadro completo'}).click();
 await toggle.click();
 await panel.getByRole('heading',{name:'Dependência anterior concluída'}).waitFor();
 // The dependent task remains blocked until the coach explicitly resolves it.
 assert.ok(await page.locator('[data-task-id="teste-sensor"]').getByRole('button',{name:'Impedimento',exact:true}).isVisible());
 await panel.getByRole('button',{name:'Revisar liberação',exact:true}).click();
 const release=page.getByRole('dialog');
 await release.getByLabel('Como foi resolvido?').fill('Comparação aprovada e resultado conferido.');
 await release.getByRole('button',{name:'Liberar tarefa'}).click();
 await release.waitFor({state:'hidden'});
 await panel.getByRole('heading',{name:'Validar a leitura do sensor de cor',exact:true}).waitFor();
 assert.equal(await panel.getByRole('heading',{name:'Dependência anterior concluída'}).count(),0);
 assert.ok(await page.locator('[data-task-id="inventario"]').getByRole('button',{name:'Impedimento',exact:true}).isVisible());
 await page.getByLabel('Perfil',{exact:true}).selectOption('student');
 await nav.getByRole('button',{name:'Kanban',exact:true}).click();
 assert.equal(await toggle.count(),0);
 assert.equal(await panel.count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS dependency panel chain and coach-only visibility',width);
 await page.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
