// Isolated UI regression: fake season data only, no real APIs or external requests.
// Start npm run dev; set MANAGEMENT_TEST_BASE and CHROMIUM_PATH as needed.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.MANAGEMENT_TEST_BASE || 'http://127.0.0.1:5173';
const profiles = [
  ['technical', ['Hoje','Kanban','Diário','Agenda','Alunos','Treino','XP da equipe','Convivência','Competição','Avisos e suplentes','Caixa de teste','Testar virada']],
  ['student', ['Hoje','Kanban','Diário','Agenda','Treino','Meu XP','Convivência','Competição']],
];

async function run() {
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  let screens=0;
  try{
    for(const scenario of [
      {width:320,panel:300},{width:390,panel:370},{width:768,panel:700},
      {width:1024,panel:680},{width:1280,panel:900},{width:1363,panel:976},{width:1440,panel:1080},
      {width:1280}, {width:390}
    ]){
      const context=await browser.newContext({viewport:{width:scenario.width,height:900},reducedMotion:'reduce'});
      const errors=[];
      try{
        await context.route('**/*',route=>{
          const u=new URL(route.request().url());
          if(u.origin!==base) return route.abort();
          if(!u.pathname.startsWith('/api/')) return route.continue();
          if(route.request().method()==='GET'&&u.pathname==='/api/team-management/mail-test')
            return route.fulfill({json:{local:true,configured:false,recipient:'coach@example.test'}});
          errors.push('Unexpected API request');return route.abort();
        });
        const page=await context.newPage();
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(base+'/previa-2027/'+(scenario.panel?'?embedded=1&panel='+scenario.panel:''));
        const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
        const panel=page.locator('.smg-demo-main');
        const controls=page.getByRole('group',{name:'Controles da simulação'});
        for(const [profile,tabs] of profiles){
          await controls.getByLabel('Perfil',{exact:true}).selectOption(profile);
          const layout=await controls.evaluate(el=>{
            const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,center:r.y+r.height/2,h:r.height}};
            const max=el.closest('.smg-demo-header').getBoundingClientRect();
            const items=[...el.querySelectorAll('.smg-preview-label,select,button')].map(rect);
            return {items,width:Math.round(max.width),left:max.left,right:max.right,nav:getComputedStyle(el.closest('.smg-demo').querySelector('.smg-demo-nav')).display};
          });
          assert.equal(layout.items.length,profile==='student'?4:3);
          assert.ok(layout.items.every(item=>item.x>=layout.left-2&&item.right<=layout.right+2&&item.h>=42),JSON.stringify({scenario,profile,layout}));
          if(layout.width>=720){
            assert.ok(Math.max(...layout.items.map(i=>i.center))-Math.min(...layout.items.map(i=>i.center))<=2,'Control centers misaligned '+JSON.stringify({scenario,profile,layout}));
          }
          assert.equal(await nav.getByRole('button').count(),tabs.length);
          for(const label of tabs){
            const button=nav.getByRole('button',{name:label,exact:true});
            await button.click();
            await panel.locator('h2,h3').first().waitFor();
            assert.equal(await button.getAttribute('aria-current'),'page');
            const fits=await panel.evaluate(el=>({inner:el.clientWidth,scroll:el.scrollWidth,page:document.documentElement.clientWidth,pageScroll:document.documentElement.scrollWidth}));
            assert.ok(fits.scroll<=fits.inner+2&&fits.pageScroll<=fits.page+2,JSON.stringify({scenario,profile,label,fits}));
            if(label==='Hoje'&&profile==='technical'){
              const hero=await panel.locator('.smg-hero').evaluate(el=>{
                const items=[...el.querySelectorAll('.smg-hero-actions button')].map(b=>b.getBoundingClientRect().y);
                return {width:el.clientWidth,items};
              });
              if(hero.width>=690) assert.ok(Math.max(...hero.items)-Math.min(...hero.items)<=2,'Os atalhos do técnico devem ficar na mesma linha quando há espaço: '+JSON.stringify({scenario,hero}));
            }
            screens++;
          }
        }
        await controls.getByRole('button',{name:'Reiniciar teste',exact:true}).click();
        const dialog=page.getByRole('dialog',{name:'Reiniciar a simulação?'});
        await dialog.waitFor();
        await dialog.getByRole('button',{name:'Cancelar',exact:true}).click();
        await dialog.waitFor({state:'hidden'});
        assert.equal(await controls.getByLabel('Perfil',{exact:true}).inputValue(),'student');
        assert.equal(await controls.getByRole('button',{name:'Reiniciar teste',exact:true}).evaluate(b=>document.activeElement===b),true);
        assert.deepEqual(errors,[]);
        console.log('PASS',scenario.width,scenario.panel?'embedded '+scenario.panel:'standalone');
        if(process.env.VISUAL_SCREENSHOTS&&scenario.width===1363) {
          await controls.getByLabel('Perfil',{exact:true}).selectOption('technical');
          await nav.getByRole('button',{name:'Hoje',exact:true}).click();
          await page.screenshot({path:process.env.VISUAL_SCREENSHOTS+'/newgears-desktop.png'});
        }
      }finally{await context.close();}
    }
    console.log('PASS',screens,'screens in 9 viewport/layout scenarios, both profiles, reset dialog and alignment.');
  }finally{await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
