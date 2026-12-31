const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});await context.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===base&&!url.pathname.startsWith('/api/')?route.continue():route.abort();});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(base+'/previa-2027/');
  const role=page.getByLabel('Perfil',{exact:true});assert.equal(await page.getByRole('button',{name:'Modo foco do treino',exact:true}).count(),0);await role.selectOption('student');
  const closing=page.getByLabel('1. O que fiz e qual foi o resultado?');await closing.fill('Rascunho fictício da garra');
  await page.getByRole('button',{name:'Modo foco do treino',exact:true}).click();
  const focus=page.getByRole('region',{name:'Modo foco do treino'});await focus.waitFor();
  await focus.getByText('Validar a leitura do sensor de cor',{exact:true}).waitFor();assert.equal(await focus.getByText('Comparar duas montagens do chassi',{exact:true}).count(),0);assert.equal(await closing.isVisible(),false);
  const clock=focus.getByLabel('Horário no modo foco');await focus.getByText('Pausa da equipe',{exact:true}).waitFor();
  await clock.selectOption({label:'10h50 · envio do resumo'});await focus.getByText('Organização e envio para avaliação',{exact:true}).waitFor();await focus.getByText('Registrar agora',{exact:true}).waitFor();
  await clock.selectOption({label:'11h10 · apresentação'});await focus.getByText('Avaliação final do treino',{exact:true}).waitFor();assert.ok(await focus.getByText(/próprias palavras/).first().isVisible());
  assert.ok(await focus.evaluate(element=>element.scrollWidth<=element.clientWidth+2&&document.documentElement.scrollWidth<=innerWidth+2));
  await focus.getByRole('button',{name:'Abrir fechamento em 3 min'}).click();await closing.waitFor();assert.equal(await closing.inputValue(),'Rascunho fictício da garra');
  await page.getByRole('button',{name:'Modo foco do treino',exact:true}).click();await focus.getByRole('button',{name:'Abrir avaliação do treino'}).click();await page.getByRole('region',{name:'Avaliação do treino'}).waitFor();assert.equal(await page.getByLabel('Horário da avaliação na simulação').inputValue(),await page.getByLabel('Horário da avaliação na simulação').locator('option').filter({hasText:'11h10 · apresentação'}).getAttribute('value'));
  await page.getByLabel('Aluno',{exact:true}).selectOption('leo');await page.getByRole('button',{name:'Modo foco do treino',exact:true}).click();await focus.getByText('Comparar duas montagens do chassi',{exact:true}).waitFor();assert.equal(await focus.getByText('Validar a leitura do sensor de cor',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);await context.close();console.log('PASS training focus',width);
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
