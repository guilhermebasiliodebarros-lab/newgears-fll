const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>{const url=new URL(route.request().url());return url.origin===base&&!url.pathname.startsWith('/api/')?route.continue():route.abort();});
   await page.goto(base+'/previa-2027/');
   const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
   await nav.getByRole('button',{name:'Resumo semanal',exact:true}).click();
   const summary=page.getByRole('region',{name:'Resumo semanal do técnico'});
   await summary.getByRole('heading',{name:'Resumo semanal do técnico'}).waitFor();
   assert.equal(await summary.getByText('Diários datados',{exact:true}).locator('..').locator('strong').innerText(),'1');
   await summary.getByRole('button',{name:'Ver texto'}).click();
   assert.doesNotMatch(await summary.getByRole('textbox',{name:'Texto para revisar antes de copiar'}).inputValue(),/Ana Costa|O sensor deu leituras/);
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Modelos de preparação',exact:true}).click();
   await page.getByRole('checkbox',{name:/Evolução do robô: decisões/}).check();
   await page.getByRole('button',{name:'Adicionar 1 ao rascunho'}).click();
   await page.getByRole('button',{name:'Radar da rubrica',exact:true}).click();
   await page.getByRole('button',{name:'Vincular evidência',exact:true}).click();
   await page.getByLabel('Tipo de registro').selectOption('diary');
   await page.getByRole('checkbox',{name:/Entrada do Diário/}).check();
   await page.getByRole('button',{name:'Salvar para a equipe',exact:true}).click();
   await page.getByText('Planejamento confirmado para a equipe.',{exact:true}).waitFor();
   await page.getByText('1 referência(s) · 1 localizada(s)').waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
   await page.getByLabel('Perfil',{exact:true}).selectOption('student');
   assert.equal(await nav.getByRole('button',{name:'Resumo semanal',exact:true}).count(),0);
   await nav.getByRole('button',{name:'Competição',exact:true}).click();
   await page.getByRole('button',{name:'Radar da rubrica',exact:true}).click();
   await page.getByText('Referências internas vinculadas').waitFor();
   assert.equal(await page.getByText(/O sensor deu leituras diferentes/).count(),0);
   assert.equal(await page.getByRole('button',{name:'Vincular evidência',exact:true}).count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('PASS expanded demo',width);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
