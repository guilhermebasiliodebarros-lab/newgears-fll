const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===base&&!url.pathname.startsWith('/api/')?route.continue():route.abort();});
   await page.goto(base+'/previa-2027/');
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   async function open(){
     await nav.getByRole('button',{name:'Desenvolvimento',exact:true}).click();
     await page.getByRole('button',{name:'Abrir central de ajuda entre alunos'}).click();
     return page.getByRole('region',{name:'Central de ajuda entre alunos'});
   }
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   let help=await open();
   await help.getByLabel('Área da prática').selectOption('code');
   await help.getByLabel('Meta técnica do treino').fill('Testar o sensor no treino');
   await help.getByRole('button',{name:'Registrar pedido de ajuda'}).click();
   await help.getByText('Pedido aberto',{exact:true}).waitFor();
   await page.getByLabel('Perfil',{exact:true}).selectOption('technical');
   help=await open();
   await page.getByLabel('Escolha um integrante').selectOption('leo');
   await page.locator('.team-skills__body').getByRole('heading',{name:'Programação',exact:true}).locator('..').getByLabel('Experiência observada').selectOption('sharing');
   await page.getByRole('button',{name:'Salvar desenvolvimento'}).click();
   await help.getByRole('option',{name:'Leo Santos · Pode compartilhar'}).waitFor({state:'attached'});
   await help.getByLabel('Colega que aceitou orientar').selectOption('leo');
   await help.getByLabel('Data combinada').fill('2027-02-03');
   await help.getByRole('button',{name:'Combinar dupla'}).click();
   await help.getByText('Dupla combinada',{exact:true}).waitFor();
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   help=await open();
   await help.getByLabel('Minha reflexão (opcional)').selectOption('repeated');
   await help.getByRole('button',{name:'Registrar minha reflexão'}).click();
   await help.getByText('Consegui repetir a experiência',{exact:false}).waitFor();
   await page.getByLabel('Aluno',{exact:true}).selectOption('leo');
   help=await open();
   await help.getByLabel('Minha reflexão (opcional)').selectOption('listened');
   await help.getByRole('button',{name:'Registrar minha reflexão'}).click();
   await help.getByText('Aprendi a ouvir outras soluções',{exact:false}).waitFor();
   await page.getByLabel('Aluno',{exact:true}).selectOption('bia');
   help=await open();
   await help.getByText('Nenhum pedido registrado.',{exact:false}).waitFor();
   assert.equal(await help.getByText('Testar o sensor no treino').count(),0);
   await page.getByLabel('Perfil',{exact:true}).selectOption('technical');
   help=await open();
   await help.getByRole('button',{name:'Confirmar acompanhamento'}).click();
   await help.getByText('Acompanhamento concluído',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS peer help',width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
