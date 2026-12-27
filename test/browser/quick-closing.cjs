const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const path=new URL(route.request().url());return path.origin===base&&!path.pathname.startsWith('/api/')?route.continue():route.abort();});
 await page.goto(base+'/previa-2027/');
 const role=page.getByLabel('Perfil',{exact:true});
 await role.selectOption('student');
 const panel=page.getByRole('region',{name:'Fechamento do treino · 3 min'});
 await page.getByRole('button',{name:'Fechamento em 3 min'}).click();
 await panel.getByLabel('1. O que fiz e qual foi o resultado?').fill('Testei a garra V2. 4 de 5 estáveis.');
 await panel.getByLabel('Ficou pendente').check();
 await panel.getByLabel('O que faltou registrar?').fill('Falta foto da versão V2.');
 await panel.getByLabel('3. Qual é o próximo passo?').fill('Repetir a foto no próximo treino.');
 await panel.getByRole('button',{name:'Salvar fechamento'}).click();
 await panel.getByText('Fechamento registrado.').waitFor();
 assert.equal(await panel.getByLabel('Ficou pendente').isChecked(),true);
 assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+2&&document.documentElement.scrollWidth<=innerWidth+2));
 await role.selectOption('technical');
 await page.getByText('Fechamento registrado',{exact:true}).click();
 await page.getByText('Evidência pendente',{exact:true}).waitFor();
 assert.ok(await page.getByText('Falta foto da versão V2.',{exact:true}).isVisible());
 await role.selectOption('student');
 await panel.getByLabel('Já registrei a evidência').check();
 await panel.getByLabel('Onde está a foto, anexo ou registro real?').fill('Referência fictícia: Diário de hoje, V2.');
 await panel.getByRole('button',{name:'Atualizar fechamento'}).click();
 await panel.getByText('Fechamento registrado.').waitFor();
 await page.reload();
 await role.selectOption('student');
 assert.ok(await panel.getByLabel('Já registrei a evidência').isChecked());
 assert.equal(await panel.getByLabel('Onde está a foto, anexo ou registro real?').inputValue(),'Referência fictícia: Diário de hoje, V2.');
 await page.getByLabel('Aluno',{exact:true}).selectOption('leo');
 await panel.getByRole('button',{name:'Salvar fechamento'}).waitFor();
 assert.equal(await panel.getByLabel('1. O que fiz e qual foi o resultado?').inputValue(),'');
 assert.deepEqual(errors,[]);
 console.log('PASS fechamento 3 min',width);
 await page.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
