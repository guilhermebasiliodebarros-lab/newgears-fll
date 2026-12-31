// Exercise actual compiled app in an isolated preview; no production data.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE || 'http://127.0.0.1:4173';
(async () => {
 const browser = await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try {
  for(const persistentFailure of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    let styleFailures=0, styleRetries=0;
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.origin!==base||u.pathname.startsWith('/api/'))return route.abort();
      if(u.pathname.startsWith('/assets/release-')&&u.pathname.endsWith('.css')){
        if(u.searchParams.get('ng-style-retry')==='1'){styleRetries++;if(persistentFailure)return route.abort();return route.continue();}
        styleFailures++;return route.abort();
      }
      return route.continue();
    });
    await page.goto(base+'/previa-2027/');
    const panel=page.getByRole('region',{name:'Passagem de bastão',exact:true});
    await panel.waitFor({timeout:15000});
    await page.waitForFunction(()=>!!document.querySelector('link[data-ng-style-retried]')?.href.includes('ng-style-retry=1'));
    assert.ok(styleFailures>=1);
    assert.equal(styleRetries,1,'one retry, never a loop');
    assert.equal(await page.getByText('Não foi possível carregar o sistema.',{exact:true}).count(),0);
    if(!persistentFailure){
      await page.waitForFunction(()=>!!document.querySelector('link[data-ng-style-retried]')?.sheet);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
    }
    console.log('PASS stylesheet recovery',persistentFailure?'persistent failure keeps app available':'transient failure recovered');
    await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
