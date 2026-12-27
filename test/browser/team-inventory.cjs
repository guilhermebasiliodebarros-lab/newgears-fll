const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',r=>{const url=new URL(r.request().url());return url.origin===base&&!url.pathname.startsWith('/api/')?r.continue():r.abort();});
  await page.goto(base+'/previa-2027/');
  const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
  await nav.getByRole('button',{name:'Oficina',exact:true}).click();
  const inventory=page.getByRole('region',{name:'Inventário e manutenção'});
  await inventory.getByText(/Nenhum material cadastrado/).waitFor();
  await inventory.getByRole('button',{name:'Cadastrar material'}).click();
  await inventory.getByLabel('Nome do material').fill('Motor fictício');
  await inventory.getByLabel('Categoria do material',{exact:true}).selectOption('motor');
  await inventory.getByLabel('Quantidade de unidades').fill('5');
  await inventory.getByLabel('Motivo, observação ou resultado').fill('Contagem fictícia');
  await inventory.getByRole('button',{name:'Salvar registro de inventário'}).click();
  await inventory.getByText('Alteração fictícia confirmada nesta simulação.').waitFor();
  await inventory.getByRole('button',{name:'Alterar situação'}).click();
  await inventory.getByLabel('Situação de destino').selectOption('defect');
  await inventory.getByLabel('Quantidade de unidades').fill('2');
  await inventory.getByLabel('Motivo, observação ou resultado').fill('Falha fictícia; item separado');
  await inventory.getByRole('button',{name:'Salvar registro de inventário'}).click();
  await inventory.getByText('Falha fictícia; item separado',{exact:true}).waitFor();
  await inventory.getByLabel('Situação',{exact:true}).selectOption('defect');
  assert.ok(await inventory.getByRole('heading',{name:'Motor fictício',exact:true}).isVisible());
  await inventory.getByRole('button',{name:'Registrar manutenção'}).click();
  await inventory.getByLabel('Motivo, observação ou resultado').fill('Encaminhado para manutenção autorizada (fictício)');
  await inventory.getByRole('button',{name:'Salvar registro de inventário'}).click();
  await inventory.getByText('Encaminhado para manutenção autorizada (fictício)',{exact:true}).waitFor();
  assert.ok(await inventory.evaluate(el=>el.scrollWidth<=el.clientWidth+2&&document.documentElement.scrollWidth<=innerWidth+2));
  await page.getByLabel('Perfil',{exact:true}).selectOption('student');
  await nav.getByRole('button',{name:'Oficina',exact:true}).click();
  assert.equal(await inventory.count(),0);
  await page.reload();await nav.getByRole('button',{name:'Oficina',exact:true}).click();
  await inventory.getByText('Falha fictícia; item separado',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS inventory demo',width);
  await page.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
