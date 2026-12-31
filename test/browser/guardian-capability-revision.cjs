const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**/*',r=>r.abort()); // completely fictitious mock; no external network
 await page.goto((process.env.TEST_BASE||'http://127.0.0.1:5173')+'/test/fixtures/guardian-capability-revision.html');
 await page.getByRole('button',{name:'Mudar revisão'}).click();
 const link=page.getByLabel('Link da família',{exact:true});
 await link.waitFor();
 assert.ok((await link.inputValue()).endsWith('b'.repeat(64)));
 await page.getByRole('button',{name:'Resolver consulta antiga'}).click();
 await page.waitForFunction(()=>document.querySelector('input')?.value.endsWith('b'.repeat(64)));
 assert.ok((await link.inputValue()).endsWith('b'.repeat(64)));
 page.once('dialog',dialog=>dialog.accept());
 await page.getByRole('button',{name:'Revogar link',exact:true}).click();
 await page.getByText('Link revogado.',{exact:true}).waitFor();
 assert.equal(await link.count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS family link stale response and revoked link not displayed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
