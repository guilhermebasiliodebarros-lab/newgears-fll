const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:390,height:844}});
try{
 await page.goto((process.env.ENGINEERING_BASE||'http://127.0.0.1:5291')+'/test/fixtures/engineering-evidence.html');
 await page.getByRole('heading',{name:'Histórico de robôs e garras'}).waitFor();
 assert.equal(await page.getByText('Antigo',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Pendências',exact:true}).click();
 await page.getByRole('button',{name:'Completar registro'}).click();
 await page.getByLabel('Resultado do teste').fill('4 de 5');
 await page.getByRole('button',{name:'Salvar teste'}).click();
 await page.getByRole('status').filter({hasText:/Registre o resultado/}).waitFor();
 await page.getByLabel('Foto real da garra').setInputFiles({name:'evidence.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJfcAAAAASUVORK5CYII=','base64')});
 await page.getByRole('button',{name:'Salvar teste'}).click();
 await page.getByRole('status').filter({hasText:'salvo'}).waitFor();
 await page.getByText('Nenhuma pendência registrada neste filtro.').waitFor();
 await page.getByRole('button',{name:'Todos',exact:true}).click();
 await page.getByText('Registro completo',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
 await page.getByLabel('Perfil').selectOption('student');
 await page.getByRole('button',{name:'Registrar foto na Central de treino'}).click();
 await page.getByRole('status').filter({hasText:'treino'}).waitFor();
 assert.equal(await page.getByText('Colibri',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Registrar no meu Diário'}).click();
 await page.getByRole('status').filter({hasText:'diário'}).waitFor();
 console.log('OK engineering browser fixture: season filter, validation, image upload, completion, mobile, student CTAs/private records');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
