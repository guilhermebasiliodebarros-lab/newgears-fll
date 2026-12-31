const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto((process.env.SKILLS_TEST_BASE||'http://localhost:5173')+'/test/fixtures/team-skills.html');
  await page.getByLabel('Algo que já está dando certo').fill('Explicou como testar o código.');
  await page.getByLabel('Meta combinada para os próximos treinos').fill('Explorar sensores.');
  await page.getByText('Programação',{exact:true}).locator('..').getByLabel('Experiência observada').selectOption('learning');
  await page.getByRole('button',{name:'Salvar desenvolvimento'}).click();
  await page.getByText('Registro confirmado').waitFor();
  await page.getByText('Autonomia',{exact:true}).locator('..').getByLabel('Experiência observada').selectOption('learning');
  await page.getByLabel('Evidência observada neste acompanhamento').fill('Repetiu o teste sem ajuda.');
  await page.getByRole('button',{name:'Salvar desenvolvimento'}).click();
  await page.getByRole('region',{name:'Minha evolução na temporada'}).getByText('A explorar → Estou praticando',{exact:true}).waitFor();

  await page.getByRole('button',{name:'Abrir mapa coletivo de habilidades e rodízio'}).click();
  const map=page.getByRole('region',{name:'Mapa coletivo de habilidades'});
  await map.getByText('Sugestão: Programação').waitFor();
  assert.equal(await map.getByText('Bia demo',{exact:true}).count(),1);
  assert.equal(await map.getByText('Sem registro',{exact:true}).count(),4);
  assert.equal(await map.getByText('Repetiu o teste sem ajuda.',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await map.getByRole('article').filter({hasText:'Bia demo'}).getByRole('button',{name:'Abrir trilha individual'}).click();
  assert.equal(await page.getByLabel('Escolha um integrante').inputValue(),'bia');
  await page.getByLabel('Perfil de teste').selectOption('student');
  assert.equal(await page.getByRole('region',{name:'Mapa coletivo de habilidades'}).count(),0);
  await page.getByText('Explicou como testar o código.').waitFor();
  assert.equal(await page.getByText('Repetiu o teste sem ajuda.',{exact:true}).count(),0);
  assert.equal(await page.getByRole('region',{name:'Minha evolução na temporada'}).count(),0);
  assert.equal(await page.getByRole('button',{name:'Salvar desenvolvimento'}).count(),0);
  assert.equal(await page.getByText('Bia demo',{exact:true}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.getByLabel('Perfil de teste').selectOption('student2');
  await page.getByText('Bia demo',{exact:true}).waitFor();
  assert.equal(await page.getByText('Explicou como testar o código.').count(),0);
  assert.equal(await page.getByText('Repetiu o teste sem ajuda.',{exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  console.log('ok - TeamSkills coach save, own-only student read and mobile');
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
