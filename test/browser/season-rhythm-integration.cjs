const assert=require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:5173/test/fixtures/next-season.html');
  const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
  await nav.getByRole('button',{name:'Competição',exact:true}).click();
  const panel=page.getByRole('region',{name:'Painel de ritmo da temporada'});
  await panel.waitFor();
  assert.equal(await panel.getByText('Programação',{exact:true}).count(),1);
  await page.screenshot({path:'/tmp/ng-rhythm-'+width+'.png',fullPage:true});
  await nav.getByRole('button',{name:'Oficina',exact:true}).click();
  await page.getByRole('button',{name:'Nova versão de garra'}).click();
  await page.getByLabel('Nome',{exact:true}).fill('Garra inventada para teste');
  await page.getByLabel('Mudança',{exact:true}).fill('Mudança fictícia');
  await page.getByRole('button',{name:'Salvar registro fictício'}).click();
  await page.getByText('Garra inventada para teste',{exact:true}).waitFor();
  await nav.getByRole('button',{name:'Desenvolvimento',exact:true}).click();
  await page.getByLabel('Meta combinada para os próximos treinos').fill('Meta fictícia');
  await page.getByRole('button',{name:'Salvar desenvolvimento'}).click();
  await page.getByText('Registro confirmado',{exact:true}).waitFor();
  await page.getByLabel('Perfil',{exact:true}).selectOption('student');
  await nav.getByRole('button',{name:'Desenvolvimento',exact:true}).click();
  await page.getByText('Meta fictícia',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Salvar desenvolvimento'}).count(),0);
  await nav.getByRole('button',{name:'Oficina',exact:true}).click();
  assert.equal(await page.getByText('Garra inventada para teste',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Registrar foto na Central de treino'}).click();
  await page.getByRole('heading',{name:'Seu treino de hoje'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('PASS integrated fictional season mobile and desktop');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
