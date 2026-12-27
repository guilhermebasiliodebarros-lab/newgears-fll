// Uses only the invented competition hub fixture. No production requests or data.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    headless: true,
  });
  let page;
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await context.route('https://**/*', route => route.abort());
    page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const base = process.env.COMPETITION_TEST_BASE || 'http://127.0.0.1:5173';
    await page.goto(`${base}/test/fixtures/competition-hub.html?general=1`);
    const region = page.getByRole('region', { name: 'Preparar a equipe, mesmo antes do torneio.' });
    const modelAction = region.getByRole('button', { name: 'Modelos de preparação', exact: true });
    await modelAction.click();
    let dialog = page.getByRole('dialog', { name: 'Modelos de preparação' });
    await dialog.getByRole('checkbox', { name: /Construção modular e manutenção do robô/ }).check();
    await dialog.getByRole('checkbox', { name: /Percurso autônomo com sensores/ }).check();
    assert.equal(await dialog.getByText('2 selecionado(s)', { exact: true }).isVisible(), true);
    const hasHorizontalOverflow = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(await hasHorizontalOverflow(), false);
    assert.equal(await dialog.evaluate(el => el.scrollWidth > el.clientWidth + 1), false, 'mobile dialog must not scroll horizontally');
    await dialog.getByRole('button', { name: 'Adicionar 2 ao rascunho', exact: true }).click();
    await page.getByRole('heading', { name: 'Um critério, uma evidência.' }).waitFor();
    await page.getByRole('heading', { name: 'Construção modular e manutenção do robô', exact: true }).waitFor();
    await page.getByText(/2 critério\(s\) adicionado\(s\) ao rascunho/).waitFor();
    await page.reload();
    await page.getByRole('button', { name: 'Critérios e evidências', exact: true }).click();
    await page.getByRole('heading', { name: 'Construção modular e manutenção do robô', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Salvar para a equipe', exact: true }).click();
    await page.getByText('Planejamento confirmado para a equipe.', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Panorama', exact: true }).click();
    await modelAction.click();
    dialog = page.getByRole('dialog', { name: 'Modelos de preparação' });
    assert.equal(await dialog.getByRole('checkbox', { name: /Construção modular e manutenção do robô/ }).isDisabled(), true, 'already saved rows remain intact');
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();

    // Student sees published evidence and readiness, never draft-edit controls.
    await page.getByLabel('Perfil de teste').selectOption('student');
    await page.getByRole('region', { name: 'Preparar a equipe, mesmo antes do torneio.' }).waitFor();
    assert.equal(await modelAction.count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Configurar competição', exact: true }).count(), 0);
    await page.getByRole('button', { name: 'Ver critérios: Evidências', exact: true }).click();
    await page.getByRole('heading', { name: 'Construção modular e manutenção do robô', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Editar Construção modular e manutenção do robô', exact: true }).count(), 0);
    assert.equal(await hasHorizontalOverflow(), false);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Panorama', exact: true }).click();
    assert.equal(await hasHorizontalOverflow(), false);
    await page.getByLabel('Perfil de teste').selectOption('admin');
    await modelAction.click();
    dialog = page.getByRole('dialog', { name: 'Modelos de preparação' });
    assert.equal(await dialog.evaluate(el => el.scrollWidth > el.clientWidth + 1), false, 'desktop dialog is contained');
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
    assert.deepEqual(errors, []);
    console.log('ok - preparation browser: models, draft persistence, save, duplicates, read-only student and responsive layouts');
  } catch (error) {
    if (page) console.error((await page.locator('body').innerText()).slice(-6000));
    throw error;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
