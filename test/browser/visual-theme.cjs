const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5197';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({viewport:{width:390,height:860}});
 try{
 const errors=[];
 await context.route('**/*',route=>{
 const url=new URL(route.request().url());
 if(url.origin!==base) return route.abort();
 if(url.pathname==='/api/team-management/username') return route.fulfill({json:{configured:true,signupOpen:false}});
 if(url.pathname.startsWith('/api/')) return route.fulfill({json:{local:true,configured:false,recipient:'coach@example.test'}});
 return route.continue();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{if(!localStorage.getItem('newgears_visual_theme')) localStorage.setItem('newgears_visual_theme','gold');});
 await page.goto(base+'/test/fixtures/username-access.html');
 await page.getByText('Entre com seu nome de usuário, não com o e-mail.').waitFor();
 assert.equal(await page.locator('html').getAttribute('data-newgears-theme'),'dark');
 assert.equal(await page.getByRole('button',{name:'Vincular conta Google existente'}).isVisible(),true);
 assert.equal(await page.getByRole('button',{name:'Criar minha conta'}).isDisabled(),true);
 for(const theme of ['light','dark']){
  await page.getByRole('button',{name:theme==='light'?'Ativar modo claro':'Ativar modo escuro'}).click();
  assert.equal(await page.locator('html').getAttribute('data-newgears-theme'),theme);
  assert.equal(await page.evaluate(()=>localStorage.getItem('newgears_visual_theme')),theme);
  await page.waitForTimeout(450); const contrasts=await page.evaluate(()=>{
    const lum=rgb=>rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((s,c,i)=>s+c*[.2126,.7152,.0722][i],0);
    const compare=(fg,bg)=>(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05);
    return ['.ng-access h2','.ng-access__intro','.ng-access__user-help','.ng-access__account-links button.text-cyan-200','.ng-access__submit'].map(sel=>{
      const node=document.querySelector(sel), fg=getComputedStyle(node).color;
      let el=node,bg=getComputedStyle(el).backgroundColor;while((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&el.parentElement){el=el.parentElement;bg=getComputedStyle(el).backgroundColor;}
      return [sel,compare(fg,bg),fg,bg];
    });
  });
  console.log(theme,contrasts); for(const [key,value] of contrasts) assert.ok(value>=4.5,theme+' '+key+' '+value);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.reload();await page.getByText('Entre com seu nome de usuário, não com o e-mail.').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-newgears-theme'),theme);
 }
 await page.getByRole('button',{name:'Vincular conta Google existente'}).click();await page.getByText(/Seu e-mail já está vinculado/).waitFor();
 await page.goto(base+'/previa-2027/');
 const nav=page.getByRole('navigation',{name:'Áreas da prévia'}),panel=page.locator('.smg-demo-main');
 for(const theme of ['light','dark']){
  await page.getByRole('button',{name:theme==='light'?'Ativar modo claro':'Ativar modo escuro'}).click();
  for(const role of ['technical','student']){
   await page.getByLabel('Perfil',{exact:true}).selectOption(role);
   const labels=await nav.getByRole('button').allTextContents();
   for(let i=0;i<labels.length;i++){
    await nav.getByRole('button').nth(i).click();await panel.locator('h2,h3').first().waitFor();
    const dims=await panel.evaluate(el=>({panel:el.clientWidth,scroll:el.scrollWidth,body:document.documentElement.scrollWidth,width:innerWidth}));
    assert.ok(dims.scroll<=dims.panel+2&&dims.body<=dims.width+2,theme+' '+role+' '+labels[i]+' overflow '+JSON.stringify(dims));
    console.log('PASS',theme,role,labels[i]);
   }
  }
 }
 assert.deepEqual(errors,[]);
 console.log('Visual theme login contrast, legacy preference, persistence, closed signup, demo tabs passed.');
 } finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
