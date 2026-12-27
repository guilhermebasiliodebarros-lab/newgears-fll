const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}});
  await context.route('https://**/*',route=>route.abort());
  const page=await context.newPage();
  await page.goto((process.env.COMPETITION_TEST_BASE||'http://127.0.0.1:5173')+'/test/fixtures/competition-hub.html?general=1');
  await page.getByRole('button',{name:'Modelos de preparação',exact:true}).click();
  await page.getByRole('checkbox',{name:/Evolução do robô: decisões/}).check();
  await page.getByRole('button',{name:'Adicionar 1 ao rascunho'}).click();
  await page.getByRole('button',{name:'Radar da rubrica',exact:true}).click();
  await page.getByRole('heading',{name:'Radar de critérios e evidências'}).waitFor();
  await page.getByRole('button',{name:'Vincular evidência',exact:true}).click();
  await page.getByLabel('Tipo de registro').selectOption('robot');
  await page.getByRole('checkbox',{name:/Atlas · demonstração/}).check();
  await page.getByLabel('Tipo de registro').selectOption('diary');
  await page.getByRole('checkbox',{name:/Entrada do Diário/}).check();
  await page.getByRole('button',{name:'Salvar para a equipe',exact:true}).click();
  await page.getByText('Planejamento confirmado para a equipe.',{exact:true}).waitFor();
  await page.reload();
  await page.getByRole('button',{name:'Radar da rubrica',exact:true}).click();
  await page.getByText('2 referência(s) · 2 localizada(s)').waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false);
  await page.getByLabel('Perfil de teste').selectOption('student');
  await page.getByRole('button',{name:'Radar da rubrica',exact:true}).click();
  await page.getByText('Referências internas vinculadas').waitFor();
  assert.equal(await page.getByText('REGISTRO PRIVADO FICTÍCIO',{exact:true}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Vincular evidência',exact:true}).count(),0);
  assert.equal(await page.getByText('Atlas · demonstração · V2',{exact:false}).count(),0);
  console.log('OK radar browser: FLL model, explicit links, persisted draft, mobile, student privacy');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
