// Fictitious preview: no production records, Firebase writes or real students.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('https://**/*',route=>route.abort());
   const base=process.env.COMPETITION_TEST_BASE||'http://127.0.0.1:5173';
   await page.goto(base+'/test/fixtures/next-season.html');
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Testes do robô',exact:true}).click();
   const region=page.getByRole('region',{name:'Central de testes do robô'});
   await region.getByText('Nenhum teste registrado nesta temporada.').waitFor();
   await region.getByRole('button',{name:'Nova missão de teste'}).click();
   let dialog=page.getByRole('dialog',{name:'Nova missão de teste'});
   await dialog.getByLabel('Código da missão (opcional)').fill('M04');
   await dialog.getByLabel('Nome da missão / objetivo').fill('Levar peça à zona');
   await dialog.getByLabel('Configuração testada (robô, garra, código, versão)').fill('Robô fictício V2');
   await dialog.getByLabel('Como saber se a missão teve sucesso?').fill('Peça toda dentro da zona sem toque manual.');
   await dialog.getByLabel('Meta interna de tempo (segundos, opcional)').fill('15');
   await dialog.getByRole('button',{name:'Criar série'}).click();
   await region.getByRole('heading',{name:'Levar peça à zona'}).waitFor();
   for(const [seconds,success] of [[12,true],[13,true],[15,false],[14,true],[11,true]]){
    await region.getByRole('button',{name:'Registrar tentativa'}).click();
    dialog=page.getByRole('dialog',{name:'Registrar tentativa'});
    await dialog.getByLabel('Resultado observado').selectOption(success?'success':'failure');
    await dialog.getByLabel('Tempo medido (segundos)').fill(String(seconds));
    if(!success){
     await dialog.getByLabel('Causa provável da falha').selectOption('mechanical');
     await dialog.getByLabel('O que realmente aconteceu?').fill('A peça caiu durante o percurso.');
    }
    await dialog.getByRole('button',{name:'Registrar tentativa'}).click();
    await dialog.waitFor({state:'hidden'});
   }
   await region.getByText('80%',{exact:true}).waitFor();
   await region.getByText('Consistente para revisão',{exact:true}).waitFor();
   await region.getByText('Garra / mecânica',{exact:true}).waitFor();
   await region.getByText('Histórico (5 tentativa(s))').click();
   const failed=region.locator('.ng-mission-attempt').filter({hasText:'A peça caiu durante o percurso.'});
   await failed.getByRole('button',{name:'Corrigir'}).click();
   dialog=page.getByRole('dialog',{name:'Corrigir tentativa'});
   await dialog.getByLabel('Resultado observado').selectOption('void');
   await dialog.getByLabel('Motivo da correção / anulação').fill('Registro duplicado');
   await dialog.getByRole('button',{name:'Salvar correção'}).click();
   await dialog.waitFor({state:'hidden'});
   await region.getByText('100%',{exact:true}).waitFor();
   await region.getByText('1 anulada(s), fora da conta').waitFor();
   await region.getByText('Histórico insuficiente',{exact:true}).waitFor();
   await page.reload();
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Testes do robô',exact:true}).click();
   await region.getByText('100%',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.screenshot({path:'/tmp/ng-mission-dark-'+width+'.png',fullPage:true});
   await page.getByRole('button',{name:'Ativar modo claro'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.screenshot({path:'/tmp/ng-mission-light-'+width+'.png',fullPage:true});
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Testes do robô',exact:true}).count(),0);
   assert.equal(await region.count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS mission attempt preview: coach create, five attempts, failure reason, consistency, correction, persisted reload, student exclusion and responsive light/dark');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
