const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844}});
    await context.route('https://**/*',route=>route.abort());
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto((process.env.SUMMARY_TEST_BASE||'http://localhost:5173')+'/test/fixtures/weekly-coach-summary.html');
    const panel=page.getByRole('region',{name:'Resumo semanal do técnico'});
    await panel.getByRole('heading',{name:'Resumo semanal do técnico'}).waitFor();
    assert.equal(await panel.getByText('Tarefas concluídas',{exact:true}).locator('..').locator('strong').innerText(),'1');
    await panel.getByRole('button',{name:'Ver texto'}).click();
    const copy=await panel.getByRole('textbox',{name:'Texto para revisar antes de copiar'}).inputValue();
    assert.doesNotMatch(copy,/PRIVATE|Fictitious evidence/);
    await panel.getByRole('button',{name:'Abrir Kanban'}).click();
    assert.equal(await page.getByText('kanban',{exact:true}).count(),1);
    await panel.getByRole('button',{name:'Semana anterior'}).click();
    assert.equal(await panel.getByText('Tarefas concluídas',{exact:true}).locator('..').locator('strong').innerText(),'0');
    assert.equal(await panel.getByText('Impedimentos ativos',{exact:true}).locator('..').locator('strong').innerText(),'1');
    await page.getByLabel('Fontes confirmadas').uncheck();
    assert.equal(await panel.getByText('Tarefas concluídas',{exact:true}).locator('..').locator('strong').innerText(),'—');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.getByLabel('Perfil').selectOption('student');
    assert.equal(await panel.count(),0);
    assert.deepEqual(errors,[]);
    console.log('ok - weekly coach summary: privacy, date toggle, unknown sources, navigation, mobile, coach only');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
