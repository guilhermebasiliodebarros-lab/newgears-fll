// Fictitious preview only: no candidate or student accounts, Firebase writes, or external requests.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('https://**/*',route=>route.abort());
   await page.goto((process.env.COMPETITION_TEST_BASE||'http://127.0.0.1:5173')+'/test/fixtures/next-season.html');
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});await nav.getByRole('button',{name:'Alunos',exact:true}).click();
   const region=page.getByRole('region',{name:'Central da Seletiva'});
   await region.getByText('Nenhuma ficha registrada nesta temporada.').waitFor();
   await region.getByRole('button',{name:'Nova ficha'}).click();
   let dialog=page.getByRole('dialog',{name:'Nova ficha'});
   await dialog.getByLabel('Nome curto ou apelido').fill('Fictício A');
   await dialog.getByLabel('Turma (opcional)').fill('7º A');
   await dialog.getByLabel('Comunicação · construção secreta — nível').selectOption('3');
   await dialog.getByLabel('O que foi observado?').fill('Explicou as posições das peças com precisão.');
   await dialog.getByRole('button',{name:'Salvar ficha'}).click();
   await region.getByRole('heading',{name:'Fictício A'}).waitFor();
   await region.getByText('1/5 observadas').waitFor();
   await region.getByText('Em avaliação',{exact:true}).last().waitFor();
   await region.getByRole('button',{name:'Revisar ficha'}).click();
   dialog=page.getByRole('dialog',{name:'Revisar ficha'});
   await dialog.getByLabel('Situação da seletiva').selectOption('shortlist');
   await dialog.getByLabel('Justificativa / próximo passo').fill('Observar também a construção no próximo encontro.');
   await dialog.getByRole('button',{name:'Salvar ficha'}).click();
   await region.locator('.ng-selection-pill').getByText('Pré-seleção').waitFor();
   await page.reload();await nav.getByRole('button',{name:'Alunos',exact:true}).click();
   await region.getByRole('heading',{name:'Fictício A'}).waitFor();
   await region.getByLabel('Filtrar situação').selectOption('selected');
   await region.getByText('Nenhuma ficha encontrada.').waitFor();
   await region.getByLabel('Filtrar situação').selectOption('all');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.getByRole('button',{name:'Ativar modo claro'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   assert.equal(await region.count(),0);
   assert.equal(await nav.getByRole('button',{name:'Alunos',exact:true}).count(),0);
   await page.getByLabel('Perfil',{exact:true}).selectOption('technical');
   await nav.getByRole('button',{name:'Alunos',exact:true}).click();
   await region.getByRole('button',{name:'Remover dados da ficha'}).click();
   dialog=page.getByRole('dialog',{name:'Remover dados da ficha'});
   await dialog.getByRole('button',{name:'Confirmar remoção'}).click();
   await region.getByText('Nenhuma ficha registrada nesta temporada.').waitFor();
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS seleção fictícia: ficha, avaliação parcial, decisão manual, filtros, reload, exclusão de aluno, limpeza da ficha, temas e larguras');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
