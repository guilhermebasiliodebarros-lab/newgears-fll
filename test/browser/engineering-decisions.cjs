const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.TEST_BASE||'http://127.0.0.1:5198';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [390,1440]){
 const page=await browser.newPage({viewport:{width,height:900}});const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const path=new URL(route.request().url());return path.origin===base&&!path.pathname.startsWith('/api/')?route.continue():route.abort();});
 await page.goto(base+'/previa-2027/');
 const nav=page.getByRole('navigation',{name:'Áreas da prévia'});
 await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 const diary=page.getByRole('region',{name:'Diário de decisões de engenharia'});
 await diary.getByRole('button',{name:'Nova decisão'}).click();
 await diary.getByLabel('Decisão tomada').fill('Alterar montagem da garra');
 await diary.getByLabel('Por que escolhemos isso?').fill('Havia torção');
 await diary.getByLabel('Qual hipótese queremos verificar?').fill('A montagem mais firme mantém alinhamento');
 await diary.getByLabel('Qual alternativa consideramos?').fill('Reforço lateral');
 await diary.getByLabel('Nome e versão do robô / garra').fill('Garra V2');
 await diary.getByRole('button',{name:'Salvar decisão'}).click();
 await diary.getByText('Decisão fictícia salva nesta simulação.').waitFor();
 await diary.getByRole('button',{name:'Pendências',exact:true}).click();
 await diary.getByText('Alterar montagem da garra',{exact:true}).waitFor();
 await diary.getByRole('button',{name:'Completar registro'}).click();
 assert.equal(await diary.getByLabel('Decisão tomada').isDisabled(),true);
 await diary.getByLabel('Resultado observado').fill('4 de 5 estáveis');
 await diary.getByLabel('Referência da evidência real').fill('Foto fictícia de demonstração V2');
 await diary.getByRole('button',{name:'Salvar decisão'}).click();
 await diary.getByText('Nenhuma decisão com pendência neste diário.').waitFor();
 await diary.getByRole('button',{name:'Todas',exact:true}).click();
 assert.ok(await diary.getByText('4 de 5 estáveis',{exact:true}).isVisible());
 assert.ok(await diary.evaluate(el=>el.scrollWidth<=el.clientWidth+2&&document.documentElement.scrollWidth<=innerWidth+2));
 await page.getByLabel('Perfil',{exact:true}).selectOption('student');
 await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 assert.equal(await diary.count(),0);
 await page.reload();await nav.getByRole('button',{name:'Oficina',exact:true}).click();
 await diary.getByText('4 de 5 estáveis',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS decisions demo',width);
 await page.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
