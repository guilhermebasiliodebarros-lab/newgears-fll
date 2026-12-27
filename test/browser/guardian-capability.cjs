const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  await page.route('https://**/*',route=>route.abort());
  page.on('pageerror',e=>errors.push(e.message));
  const base=process.env.PORTAL_TEST_BASE||'http://127.0.0.1:5209';
  await page.goto(base+'/#consulta=invalid');
  await page.getByRole('heading',{name:'Link inválido'}).waitFor();
  await page.goto(base+'/#consulta='+'a'.repeat(64));
  await page.getByRole('heading',{name:'Acompanhamento familiar'}).waitFor();
  assert.equal(await page.getByText('Entrar no portal').count(),0);
  assert.equal(await page.locator('input').count(),0);
  await page.getByRole('button',{name:'Encerrar consulta'}).click();
  await page.getByRole('button',{name:'Reabrir consulta'}).waitFor();
  await page.getByText('Consulta encerrada.').waitFor();
  await page.getByRole('button',{name:'Reabrir consulta'}).click();
  await page.getByRole('button',{name:'Encerrar consulta'}).waitFor();
  await page.goto(base+'/#consulta=invalid');
  await page.getByRole('heading',{name:'Link inválido'}).waitFor();
  assert.equal(await page.getByRole('region',{name:'Resumo de acompanhamento'}).count(),0);
  await page.goto(base+'/#consulta='+'b'.repeat(64));
  await page.getByRole('button',{name:'Encerrar consulta'}).waitFor();
  assert.equal(await page.locator('input').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('ok - consulta familiar sem conta, link inválido, sem campos de login/código, mobile');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
