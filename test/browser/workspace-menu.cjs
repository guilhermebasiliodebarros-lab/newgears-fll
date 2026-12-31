const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base=process.env.TEST_BASE || 'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for(const width of [390,1440]){
   const ctx=await browser.newContext({viewport:{width,height:900}});
   await ctx.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===base&&!url.pathname.startsWith('/api/')?route.continue():route.abort()});
   const page=await ctx.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'/previa-2027/');
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   const toggle=page.getByText('Personalizar menu',{exact:true});
   await toggle.click();
   await page.getByRole('button',{name:'Fixar Kanban nos favoritos'}).click();
   await page.getByRole('button',{name:'Fixar Alunos nos favoritos'}).click();
   await page.getByRole('button',{name:'Mover favorito Alunos para cima'}).click();
   await page.getByRole('button',{name:'Mover Kanban para cima',exact:true}).click();
   await page.getByRole('button',{name:'Mover grupo Gestão para cima'}).click();
   assert.deepEqual(await nav.locator('[aria-label="Favoritos"] button').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label'))),['Alunos (favorito)','Kanban (favorito)']);
   assert.ok((await nav.getByRole('button',{name:'Kanban',exact:true}).evaluate(e=>e.parentElement.innerText)).indexOf('Kanban') < (await nav.getByRole('button',{name:'Kanban',exact:true}).evaluate(e=>e.parentElement.innerText)).indexOf('Manual do integrante'));
   assert.deepEqual(await nav.locator('.smg-nav-group:not([aria-label]) > span:first-child').allTextContents(),['Rotina da equipe','Gestão','Acompanhamento']);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
   await toggle.click();
   await page.reload();
   await nav.getByRole('button',{name:'Kanban (favorito)'}).waitFor();
   await nav.getByRole('button',{name:'Kanban (favorito)'}).click();
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   assert.equal(await nav.getByRole('button',{name:'Alunos (favorito)'}).count(),0);
   assert.equal(await nav.getByRole('button',{name:'Kanban (favorito)'}).count(),0);
   await toggle.click();
   assert.equal(await page.getByRole('button',{name:'Fixar Alunos nos favoritos'}).count(),0);
   await page.getByRole('button',{name:'Fixar Treino nos favoritos'}).click();
   await toggle.click();
   await nav.getByRole('button',{name:'Treino (favorito)'}).waitFor();
   await page.getByLabel('Perfil',{exact:true}).selectOption('technical');
   await nav.getByRole('button',{name:'Alunos (favorito)'}).waitFor();
   assert.equal(await nav.getByRole('button',{name:'Treino (favorito)'}).count(),0);
   await toggle.click();
   await page.getByRole('button',{name:'Restaurar ordem original'}).click();
   assert.deepEqual(await nav.locator('.smg-nav-group:not([aria-label]) > span:first-child').allTextContents(),['Rotina da equipe','Acompanhamento','Gestão']);
   await nav.getByRole('button',{name:'Alunos (favorito)'}).waitFor();
   await toggle.click();
   // Actual workspace navigation using the existing fictitious training fixture.
   await page.goto(base+'/test/fixtures/training-hub.html');
   if(width<1100)await page.getByRole('button',{name:'Abrir menu'}).click();
   const side=page.getByRole('navigation',{name:'Áreas do sistema'});
   await side.getByText('Personalizar menu',{exact:true}).click();
   await side.getByRole('button',{name:'Fixar Central de treino nos favoritos'}).click();
   await side.getByRole('button',{name:'Mover Central de treino para cima',exact:true}).click();
   await side.getByRole('button',{name:'Central de treino (favorito)',exact:true}).waitFor();
   const group=side.getByRole('region',{name:'Principal',exact:true});
   assert.equal(await group.getByRole('button',{name:'Central de treino',exact:true}).count(),1);
   await side.getByText('Personalizar menu',{exact:true}).click();
   await side.getByRole('button',{name:'Central de treino (favorito)',exact:true}).click();
   await page.reload();
   if(width<1100)await page.getByRole('button',{name:'Abrir menu'}).click();
   await side.getByRole('button',{name:'Central de treino (favorito)',exact:true}).waitFor();
   assert.deepEqual(errors,[]);
   console.log('PASS menu customization, scope, persistence, reset, actual sidebar',width);
   await ctx.close();
  }
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
