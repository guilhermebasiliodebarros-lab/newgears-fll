// End-to-end local Firebase pilot. Never accepts a remote base or sends external requests.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base='http://127.0.0.1:5173';
const localOrigins=new Set([base,'http://127.0.0.1:9099','http://127.0.0.1:8182']);
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 const context=await browser.newContext({viewport:{width:1360,height:900}});
 const errors=[];
 try{
   await context.route('**/*',route=>{
     const url=new URL(route.request().url());
     if(!localOrigins.has(url.origin))return route.abort();
     if(url.origin===base&&url.pathname==='/api/team-management/username'){
       const data=route.request().postDataJSON();
       if(data.action==='status')return route.fulfill({status:200,json:{configured:true,signupOpen:false}});
       if(data.action==='my')return route.fulfill({status:200,json:{username:'fake.b'}});
       if(data.action==='login'&&data.username==='fake.b'&&data.password==='Only-local-test-39!')return route.fulfill({status:200,json:{email:'b@example.invalid'}});
       return route.fulfill({status:401,json:{error:'Usuário ou senha incorretos.'}});
     }
     if(url.origin===base&&url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'API externa desabilitada neste teste local.'}});
     return route.continue();
   });
   const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
   await page.goto(base);
   await page.getByLabel('Seu usuário').fill('fake.b');
   await page.getByLabel('Sua senha').fill('Only-local-test-39!');
   await page.getByRole('button',{name:'Entrar na base'}).click();
   await page.locator('#team-username').waitFor({state:'hidden',timeout:30000});
   await page.getByText('Fake b',{exact:false}).first().waitFor({timeout:30000});
   const initial=await page.locator('body').innerText();
   assert.doesNotMatch(initial,/Fake private note|Task a/);
   console.log('PASS actual student login interface');
   console.log('Visible navigation:',(await page.getByRole('button').allTextContents()).map(s=>s.trim()).filter(Boolean).slice(0,35).join(' | '));
   const kanban=page.getByRole('button',{name:'Kanban',exact:true});
   if(await kanban.count()&&await kanban.first().isVisible())await kanban.first().click();
   else {
     const link=page.getByText('Kanban',{exact:true});
     await link.first().click();
   }
   await page.getByText('Task b',{exact:true}).first().waitFor({timeout:30000});
   assert.equal(await page.getByText('Task a',{exact:true}).count(),0);
   assert.equal(await page.getByText('Fake private note',{exact:true}).count(),0);
   console.log('PASS actual Kanban view with scoped tasks');
   await page.getByRole('button',{name:'Meu XP',exact:true}).first().click();
   if(process.env.NEWGEARS_STUDENT_STAGE==='1')await page.getByRole('heading',{name:'Extrato de XP'}).waitFor({timeout:30000});
   else await page.getByText('Seu saldo está disponível. O extrato detalhado ainda precisa ser habilitado pelo técnico.').waitFor({timeout:30000});
   await page.getByText('99 XP',{exact:true}).first().waitFor({timeout:30000});
   console.log('PASS actual personal XP panel');
   await page.getByRole('button',{name:'Loja New Gears',exact:true}).first().click();
   await page.getByLabel('Saldo de 40 Gears').waitFor({timeout:30000});
   console.log('PASS actual private Gears wallet');
   if(process.env.NEWGEARS_STUDENT_STAGE==='1'){
     await page.getByRole('button',{name:'Relatórios Semanais',exact:true}).first().click();
     await page.getByText('Fake visible report',{exact:true}).waitFor({timeout:30000});
     assert.equal(await page.getByText('Fake updated report',{exact:true}).count(),0);
     console.log('PASS private weekly reports interface');
     await page.getByRole('button',{name:'Convivência',exact:true}).first().click();
     await page.getByRole('heading',{name:'Meus combinados'}).waitFor({timeout:30000});
     assert.equal(await page.getByText('Fictitious observed incident.',{exact:true}).count(),0);
     console.log('PASS isolated conduct interface');
     await page.getByRole('button',{name:'Agenda',exact:true}).first().click();
     await page.getByText('Fake team agenda',{exact:true}).filter({visible:true}).first().waitFor({timeout:30000});
     await page.getByRole('button',{name:'Central de competição',exact:true}).first().click();
     await page.getByText('Fake team competition',{exact:true}).filter({visible:true}).first().waitFor({timeout:30000});
     console.log('PASS actual agenda and competition views');
   }
   await page.getByRole('button',{name:'Sair',exact:true}).first().click();
   await page.getByLabel('Seu usuário').waitFor({timeout:30000});
   assert.equal(await page.getByText('99 XP',{exact:true}).count(),0);
   console.log('PASS logout clears student interface');
   assert.deepEqual(errors,[]);
 } finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
