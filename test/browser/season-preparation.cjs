// Only the fictional 2027 preview; no Firebase writes or real student data.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try {
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('https://**/*',route=>route.abort());
   const base=process.env.COMPETITION_TEST_BASE||'http://127.0.0.1:5173';
   await page.goto(base+'/test/fixtures/next-season.html');
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('region',{name:'Visão rápida do plano de preparação'}).waitFor();
   await page.getByRole('button',{name:'Ver linha do tempo'}).click();
   const region=page.getByRole('region',{name:'Plano de preparação para o torneio'});
   await region.getByRole('heading',{name:'Linha do tempo semanal'}).waitFor();
   await region.getByText('Data do torneio ainda a definir').waitFor();
   await region.getByText(/Ainda sem histórico suficiente/).waitFor();
   await region.getByRole('button',{name:'Validar a leitura do sensor de cor'}).waitFor();
   assert.equal(await region.getByRole('button',{name:'Comparar duas montagens do chassi'}).count(),1);
   assert.equal(await region.getByText('Registro pendente',{exact:true}).count(),1);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page does not overflow viewport');
   await page.screenshot({path:'/tmp/ng-season-preparation-dark-'+width+'.png',fullPage:true});
   await page.getByRole('button',{name:'Ativar modo claro'}).click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'light mode does not overflow');
   await page.screenshot({path:'/tmp/ng-season-preparation-light-'+width+'.png',fullPage:true});
   await region.getByRole('button',{name:'Validar a leitura do sensor de cor'}).click();
   await nav.getByRole('button',{name:'Kanban',exact:true}).waitFor();
   assert.equal(await nav.getByRole('button',{name:'Kanban',exact:true}).getAttribute('aria-current'),'page');
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Plano semanal',exact:true}).click();
   await region.getByRole('button',{name:'Validar a leitura do sensor de cor'}).waitFor();
   assert.equal(await region.getByRole('button',{name:'Comparar duas montagens do chassi'}).count(),0,'student sees only own goal');
   assert.equal(await region.getByRole('button',{name:'Definir metas no Kanban'}).count(),0);
   assert.equal(await region.getByRole('heading',{name:'Previsão de conclusão das metas'}).count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS preparation timeline: fictional coach + student, task link, evidence gaps, no-history state, desktop/mobile light/dark');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
