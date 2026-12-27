const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}});await context.route('https://**/*',route=>route.abort());
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
  const base=process.env.PORTAL_TEST_BASE||'http://localhost:5173';
  await page.goto(base+'/test/fixtures/guardian-portal.html');await page.getByLabel('Aprendizagens',{exact:true}).fill('Aprendeu a calibrar sensores.');
  await page.getByRole('button',{name:'Prévia do que será compartilhado'}).click();
  await page.getByText('Aprendeu a calibrar sensores.',{exact:true}).last().waitFor();
  await page.getByRole('button',{name:'Criar portal e publicar resumo'}).click();
  await page.getByText('Resumo publicado. Nenhuma mensagem foi enviada.').waitFor();
  await page.getByLabel('E-mail autorizado',{exact:true}).fill('familia@example.invalid');
  await page.getByRole('button',{name:'Autorizar acesso',exact:true}).click();
  await page.getByText('familia@example.invalid',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Revogar',exact:true}).click();
  await page.getByText(/Responsável familiar · Revogado/).waitFor();
  await page.getByRole('button',{name:'Desativar link para todos',exact:true}).click();
  await page.getByText(/Link desativado. Os destinatários não podem ler/).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByLabel('Escolher integrante').selectOption('b');
  await page.getByLabel('Aprendizagens',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('Aprendizagens',{exact:true}).inputValue(),'');
  await page.getByLabel('Perfil').selectOption('student');
  assert.equal(await page.getByRole('region',{name:'Família e gestão'}).count(),0);
  // The real application route rejects an invalid link instead of falling into team login.
  await page.goto(base+'/?portal=invalid');
  await page.getByRole('heading',{name:'Link inválido',exact:true}).waitFor();
  assert.equal(await page.getByLabel('Seu usuário',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);console.log('ok - guardian portal: coach demo, privacy preview, grant/revoke, peer isolation, mobile, separate invalid route');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
