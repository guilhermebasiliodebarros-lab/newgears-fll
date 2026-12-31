// Fictitious demo only: tools write to the preview session, never real students or Firebase.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},acceptDownloads:true,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('https://**/*',route=>route.abort());
   const base=process.env.TEST_BASE||'http://127.0.0.1:5173';
   await page.goto(base+(process.env.TEST_BASE?'/previa-2027/':'/test/fixtures/next-season.html'));
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Dossiê do torneio',exact:true}).click();
   const dossier=page.getByRole('region',{name:'Dossiê do torneio'});
   const charts=dossier.getByRole('region',{name:'Desempenho dos testes do robô'});
   await charts.getByText('Nenhuma série de testes registrada nesta temporada.').waitFor();
   await charts.getByRole('button',{name:'Abrir Central de Testes'}).click();
   const region=page.getByRole('region',{name:'Central de testes do robô'});
   const addSeries=async(name,configuration)=>{
    await region.getByRole('button',{name:'Nova missão de teste'}).click();
    const dialog=page.getByRole('dialog',{name:'Nova missão de teste'});
    await dialog.getByLabel('Código da missão (opcional)').fill('M01');
    await dialog.getByLabel('Nome da missão / objetivo').fill(name);
    await dialog.getByLabel('Configuração testada (robô, garra, código, versão)').fill(configuration);
    await dialog.getByLabel('Como saber se a missão teve sucesso?').fill('Peça toda dentro da zona sem toque manual.');
    await dialog.getByLabel('Meta interna de tempo (segundos, opcional)').fill('30');
    await dialog.getByRole('button',{name:'Criar série'}).click();
    await dialog.waitFor({state:'hidden'});
   };
   await addSeries('Entrega de peça','Robô fictício V1');
   let card=region.locator('.ng-mission-card').filter({hasText:'Robô fictício V1'});
   for(const [seconds,outcome] of [[24,'success'],[32,'failure']]){
    await card.getByRole('button',{name:'Registrar tentativa'}).click();
    const dialog=page.getByRole('dialog',{name:'Registrar tentativa'});
    await dialog.getByLabel('Resultado observado').selectOption(outcome);
    await dialog.getByLabel('Tempo medido (segundos)').fill(String(seconds));
    if(outcome==='failure'){
     await dialog.getByLabel('Causa provável da falha').selectOption('mechanical');
     await dialog.getByLabel('O que realmente aconteceu?').fill('Observação privada fictícia');
    }
    await dialog.getByRole('button',{name:'Registrar tentativa'}).click();
    await dialog.waitFor({state:'hidden'});
   }
   await addSeries('Entrega de peça','Robô fictício V2');
   await page.getByRole('button',{name:'Dossiê do torneio',exact:true}).click();
   await charts.getByText('50% de acerto · 2 tentativa(s)',{exact:true}).waitFor();
   await charts.getByText('Sem tentativa válida',{exact:true}).waitFor();
   await charts.getByText('Média de todas as tentativas válidas: 28 s · média dos acertos: 24 s · melhor acerto: 24 s',{exact:true}).waitFor();
   await charts.getByText('Garra / mecânica: 1',{exact:true}).waitFor();
   assert.equal(await charts.locator('.ng-dossier-attempt-line').count(),2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   const review=dossier.getByLabel('Revisei os títulos, detalhes e fotos selecionados; não há dados pessoais ou rostos no conteúdo que vou exportar.');
   await review.check();
   async function download(){const pending=page.waitForEvent('download');await dossier.getByRole('button',{name:'Baixar dossiê HTML'}).click();return fs.readFile(await (await pending).path(),'utf8');}
   assert.ok(!(await download()).includes('Taxa de acerto: 50%'));
   await dossier.getByLabel('Incluir gráficos e resultados dos testes consultados',{exact:false}).check();
   assert.equal(await review.isChecked(),false);
   await review.check();
   let html=await download();
   assert.ok(html.includes('Taxa de acerto: 50%'));assert.ok(html.includes('Média de todas as tentativas válidas: 28 s'));assert.ok(!html.includes('Robô fictício V1'));assert.ok(!html.includes('Observação privada fictícia'));
   await dossier.getByLabel('Incluir nomes de soluções, mudanças, resultados e decisões técnicas revisadas.').check();
   await review.check();
   html=await download();assert.ok(html.includes('Robô fictício V1'));assert.ok(html.includes('Robô fictício V2'));assert.ok(!html.includes('Observação privada fictícia'));
   await page.getByRole('button',{name:'Ativar modo claro'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Dossiê do torneio',exact:true}).count(),0);
   assert.equal(await charts.count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS mission charts dossier: two configurations, observed metrics, export opt-in, private notes excluded, mobile/desktop and student exclusion');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
