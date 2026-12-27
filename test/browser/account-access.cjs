const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/test/fixtures/account-access.html');if(width<1100)await page.getByRole('button',{name:'Abrir menu',exact:true}).click();
 await page.getByRole('button',{name:'Acesso e senha',exact:true}).click();
 const modal=page.getByRole('dialog',{name:'Acesso e senha',exact:true});await modal.getByText('fake.gui',{exact:true}).waitFor();
 await modal.getByLabel('Nova senha',{exact:true}).fill('fixture-password');await modal.getByLabel('Confirme a nova senha',{exact:true}).fill('fixture-password');
 await modal.getByRole('button',{name:'Salvar e testar login'}).click();
 if(await modal.getByRole('button',{name:'Confirmar conta Google'}).isVisible()){
  await modal.getByRole('button',{name:'Confirmar conta Google'}).click();await modal.getByText('Conta Google confirmada.',{exact:false}).waitFor();
  await modal.getByLabel('Nova senha',{exact:true}).fill('fixture-password');await modal.getByLabel('Confirme a nova senha',{exact:true}).fill('fixture-password');
  await modal.getByRole('button',{name:'Salvar e testar login'}).click();
 }
 await modal.getByText('Login por usuário e senha validado.',{exact:false}).waitFor();
 assert.equal(await modal.getByLabel('Nova senha',{exact:true}).inputValue(),'');
 await modal.getByRole('button',{name:'Testar senha atual'}).click();await modal.getByLabel('Senha atual',{exact:true}).fill('invalid-fixture');
 await modal.getByRole('button',{name:'Testar login sem sair'}).click();await modal.getByText('Senha fictícia rejeitada.',{exact:true}).waitFor();
 assert.equal(await modal.getByLabel('Senha atual',{exact:true}).inputValue(),'');
 await modal.getByLabel('Senha atual',{exact:true}).fill('fixture-password');await modal.getByRole('button',{name:'Testar login sem sair'}).click();await modal.getByText('Login por usuário e senha validado.',{exact:false}).waitFor();
 assert.ok(await modal.evaluate(e=>e.scrollWidth<=e.clientWidth+2));await modal.getByRole('button',{name:'Fechar janela'}).click();await page.getByText('Painel fictício ativo').waitFor();
 assert.deepEqual(errors,[]);console.log('PASS account access responsive',width);await page.close();
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
