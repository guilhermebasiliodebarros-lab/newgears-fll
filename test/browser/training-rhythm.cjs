const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async () => {
 const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH, args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for (const width of [390,1440]) {
   const page = await browser.newPage({viewport:{width,height:900}});
   const errors = []; page.on('pageerror', error => errors.push(error.message));
   await page.goto('http://127.0.0.1:5173/test/fixtures/training-hub.html');
   await page.getByLabel('Objetivo deste treino').fill('Testar a garra');
   await page.getByLabel('Meta 2',{exact:true}).fill('Comparar versão 1 e 2');
   await page.getByLabel('Concluída',{exact:true}).first().check();
   await page.getByRole('button',{name:'Começar treino'}).click();
   await page.getByLabel(/Nome e versão do robô/).check();
   await page.reload();
   assert.equal(await page.getByLabel('Meta 2',{exact:true}).inputValue(),'Comparar versão 1 e 2');
   assert.equal(await page.getByLabel(/Nome e versão do robô/).isChecked(),true);
   await page.getByRole('button',{name:'Concluir e registrar'}).click();
   assert.equal(await page.getByLabel('Meta 2',{exact:true}).isDisabled(),true);
   assert.equal(await page.getByText(/1\/1 metas complementares · 1\/3/).count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS training rhythm mobile/desktop');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
