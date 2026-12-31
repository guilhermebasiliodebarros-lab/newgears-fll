// Uses only fictitious preview state and blocks external network requests.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5173';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{const u=new URL(route.request().url());return u.origin===base&&!u.pathname.startsWith('/api/')?route.continue():route.abort();});
   await page.goto(base+'/previa-2027/');
   const role=page.getByLabel('Perfil',{exact:true});
   const handoff=page.getByRole('region',{name:'Passagem de bastão',exact:true});
   await role.selectOption('student');
   const closing=page.getByRole('region',{name:'Fechamento do treino · 3 min'});
   await closing.getByLabel('1. O que fiz e qual foi o resultado?').fill('Garra Âncora V2: 2 de 5 testes.');
   await closing.getByLabel('Já registrei a evidência').check();
   await closing.getByLabel('Onde está a foto, anexo ou registro real?').fill('Foto fictícia em Oficina, V2.');
   await closing.getByLabel('3. Qual é o próximo passo?').fill('Diminuir abertura e testar novamente.');
   await closing.getByRole('button',{name:'Salvar fechamento'}).click();
   await closing.getByText('Fechamento registrado.').waitFor();
   assert.equal(await handoff.getByRole('button',{name:'Nova passagem'}).count(),0);
   await role.selectOption('technical');
   await handoff.getByRole('button',{name:'Nova passagem'}).click();
   await handoff.getByRole('button',{name:/Usar fechamento de/}).first().click();
   assert.equal(await handoff.getByLabel('Último teste e resultado').inputValue(),'Garra Âncora V2: 2 de 5 testes.');
   // Cancel leaves the original date and draft unchanged; accepting clears
   // copied evidence and result so another day cannot inherit them.
   page.once('dialog',dialog=>dialog.dismiss());
   await handoff.getByLabel('Dia do registro').fill('2027-02-16');
   assert.equal(await handoff.getByLabel('Dia do registro').inputValue(),'2027-02-17');
   assert.equal(await handoff.getByLabel('Último teste e resultado').inputValue(),'Garra Âncora V2: 2 de 5 testes.');
   page.once('dialog',dialog=>dialog.accept());
   await handoff.getByLabel('Dia do registro').fill('2027-02-16');
   assert.equal(await handoff.getByLabel('Último teste e resultado').inputValue(),'');
   await handoff.getByLabel('Dia do registro').fill('2027-02-17');
   await handoff.getByRole('button',{name:/Usar fechamento de/}).first().click();
   assert.equal(await handoff.getByRole('button',{name:'Publicar passagem'}).isDisabled(),true);
   await handoff.getByLabel(/Conferi: somente informações técnicas/).check();
   await handoff.getByRole('button',{name:'Publicar passagem'}).click();
   await handoff.getByText(/Último teste e resultado: Garra Âncora V2/).waitFor();
   await page.screenshot({path:'/tmp/ng-handoff-dark-'+width+'.png',fullPage:true});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await role.selectOption('student');
   await page.getByLabel('Aluno',{exact:true}).selectOption('leo');
   await handoff.getByText(/Último teste e resultado: Garra Âncora V2/).waitFor();
   assert.equal(await handoff.getByRole('button',{name:'Retirar registro incorreto'}).count(),0);
   assert.equal(await handoff.getByRole('button',{name:'Nova passagem'}).count(),0);
   await page.getByRole('navigation',{name:'Áreas da prévia'}).getByRole('button',{name:'Agenda',exact:true}).click();
   assert.equal(await page.getByText('Passagem de bastão · Garras',{exact:true}).count(),0);
   await role.selectOption('technical');
   await handoff.getByText(/Último teste e resultado: Garra Âncora V2/).waitFor();
   await page.getByRole('button',{name:'Ativar modo claro'}).click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.screenshot({path:'/tmp/ng-handoff-light-'+width+'.png',fullPage:true});
   await handoff.getByRole('button',{name:'Retirar registro incorreto'}).click();
   await handoff.getByRole('button',{name:'Confirmar retirada'}).click();
   await handoff.getByText(/Ainda não há passagens publicadas/).waitFor();
   await page.reload();
   await handoff.getByText(/Ainda não há passagens publicadas/).waitFor();
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS rotation handoff',width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
