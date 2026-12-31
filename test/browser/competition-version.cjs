// The public fictitious preview is isolated from production accounts and APIs.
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
 const panel=page.getByRole('region',{name:'Versão oficial de competição'});
 await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 await panel.getByText('Sem versão oficial definida',{exact:true}).waitFor();
 await panel.getByRole('button',{name:'Congelar versão oficial'}).click();
 await panel.getByRole('combobox',{name:'Versão do robô'}).selectOption('demo-robot');
 assert.equal(await panel.getByRole('button',{name:'Confirmar congelamento'}).isDisabled(),true);
 await panel.getByLabel(/Há registros sem foto/).check();
 await panel.getByLabel(/Conferi a seleção/).check();
 await panel.getByRole('button',{name:'Confirmar congelamento'}).click();
 await panel.getByText('Configuração congelada',{exact:true}).waitFor();
 await nav.getByRole('button',{name:'Competição',exact:true}).click();
 await page.getByRole('button',{name:'Dossiê do torneio',exact:true}).click();
 const dossier=page.getByRole('region',{name:'Dossiê do torneio'});
 await dossier.getByText('Congelada · Revisão 1',{exact:true}).waitFor();
 await dossier.getByText('Robô: Robô Aurora (fictício) · V1',{exact:true}).waitFor();
 await nav.getByRole('button',{name:'Agenda',exact:true}).click();
 assert.equal(await page.getByText('Configuração oficial confirmada',{exact:true}).count(),0);
 await page.getByLabel('Perfil',{exact:true}).selectOption('student');
 await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 await panel.getByText('Configuração congelada',{exact:true}).waitFor();
 assert.equal(await panel.getByRole('button',{name:'Reabrir configuração'}).count(),0);
 await page.getByLabel('Perfil',{exact:true}).selectOption('technical');
 await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 await panel.getByRole('button',{name:'Reabrir configuração'}).click();
 await panel.getByLabel('Motivo da reabertura').fill('Revisar estabilidade na mesa');
 await panel.getByLabel(/Confirmo que a versão deixa/).check();
 await panel.getByRole('button',{name:'Confirmar reabertura'}).click();
 await panel.getByText('Reaberta para revisão',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await page.getByRole('button',{name:'Ativar modo claro'}).click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
 await page.reload();await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 await panel.getByText('Reaberta para revisão',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);await page.close();console.log('PASS official competition version, read-only student, dossier, history and agenda exclusion',width);
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
