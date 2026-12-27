const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const base=process.env.PORTAL_TEST_BASE||'http://127.0.0.1:5209';
  await page.goto(base+'/#consulta=invalid');
  await page.getByRole('heading',{name:'Link inválido'}).waitFor();
  await page.goto(base+'/#consulta='+'a'.repeat(40));
  await page.getByRole('heading',{name:'Acompanhamento familiar'}).waitFor();
  assert.equal(await page.getByText('Entrar no portal').count(),0);
  await page.getByLabel('Código recebido do técnico').fill('wrong');
  await page.getByRole('button',{name:'Consultar resumo'}).click();
  await page.getByText('Confira o código de 8 caracteres.').waitFor();
  await page.goto(base+'/#consulta=invalid');
  await page.getByRole('heading',{name:'Link inválido'}).waitFor();
  assert.equal(await page.getByLabel('Código recebido do técnico').count(),0);
  await page.goto(base+'/#consulta='+'b'.repeat(40));
  await page.getByLabel('Código recebido do técnico').waitFor();
  assert.equal(await page.getByLabel('Código recebido do técnico').inputValue(),'');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('ok - consulta familiar sem conta, link inválido, código, mobile');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
