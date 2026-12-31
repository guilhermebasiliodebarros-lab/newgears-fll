// Fictional preview only. No access to Firebase or real student records.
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
   const base=process.env.TEST_BASE||process.env.COMPETITION_TEST_BASE||'http://127.0.0.1:5173';
   await page.goto(base+(process.env.TEST_BASE?'/previa-2027/':'/test/fixtures/next-season.html'));
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   await nav.waitFor();
   // Insert a synthetic equipment-only pixel in the existing fictitious model;
   // the live demo does not allow a real photo upload.
   await page.evaluate(()=>{
    const key='newgears-previa-temporada-v1',model=JSON.parse(sessionStorage.getItem(key));
    model.engineeringDemo=[{id:'demo-robot-photo',kind:'robot',seasonId:'preparacao-2027',name:'Robô fictício com foto',version:'V2',changes:'Mudança técnica fictícia',testResult:'4 de 5',date:'2027-02-17',image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jJfcAAAAASUVORK5CYII='}];
    sessionStorage.setItem(key,JSON.stringify(model));
   });
   await page.reload();
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Dossiê do torneio',exact:true}).click();
   const dossier=page.getByRole('region',{name:'Dossiê do torneio'});
   await dossier.getByRole('heading',{name:'O que falta revisar'}).waitFor();
   await dossier.getByRole('heading',{name:'Robô fictício com foto · V2'}).waitFor();
   assert.equal(await dossier.getByRole('button',{name:'Baixar dossiê HTML'}).isDisabled(),true);
   assert.equal(await dossier.getByText('Ana Costa',{exact:true}).count(),0);
   await dossier.getByRole('button',{name:'Revisar foto'}).click();
   await dossier.getByRole('img',{name:'Foto técnica para revisão'}).waitFor();
   await dossier.getByLabel('Revisei esta foto e desejo incluí-la no arquivo.').check();
   await dossier.getByLabel('Incluir nomes de soluções, mudanças, resultados e decisões técnicas revisadas.').check();
   await dossier.getByLabel('Revisei os títulos, detalhes e fotos selecionados; não há dados pessoais ou rostos no conteúdo que vou exportar.').check();
   const promise=page.waitForEvent('download');
   await dossier.getByRole('button',{name:'Baixar dossiê HTML'}).click();
   const download=await promise;
   const content=await fs.readFile(await download.path(),'utf-8');
   assert.ok(content.includes('NEW GEARS · DOSSIÊ DO TORNEIO'));
   assert.ok(content.includes('Mudança técnica fictícia'));
   assert.ok(content.includes('data:image/png;base64,'));
   assert.ok(!content.includes('Ana Costa'));
   assert.ok(!content.includes('O sensor deu leituras diferentes'));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.screenshot({path:'/tmp/ng-dossier-dark-'+width+'.png',fullPage:true});
   await page.getByRole('button',{name:'Ativar modo claro'}).click();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
   await page.screenshot({path:'/tmp/ng-dossier-light-'+width+'.png',fullPage:true});
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   assert.equal(await page.getByRole('button',{name:'Dossiê do torneio',exact:true}).count(),0);
   assert.equal(await page.getByRole('region',{name:'Dossiê do torneio'}).count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
  }
  console.log('PASS tournament dossier: fictitious coach, scoped evidence, deliberate photo inclusion, HTML download, student exclusion, responsive light/dark');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
