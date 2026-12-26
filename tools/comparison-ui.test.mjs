import assert from 'node:assert/strict';
import test from 'node:test';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'https://app.test';
const dir = resolve('dist/mercacount/browser');
const headers = {
  'access-control-allow-origin': origin,
  'access-control-allow-headers': 'Content-Type, Authorization',
  'access-control-allow-methods': 'GET, POST, PUT',
};
const offer = (id, name, store, quantity, totalCents) => ({
  product: { id, store, name, imageUrl: origin + '/assets/stores/lidl.svg', packaging: '1 l', unitPriceCents: totalCents / quantity },
  quantity, totalCents, perUnitCents: totalCents / quantity, size: { amount: 1, unit: 'l' },
});
const original = offer(1, 'Leche entera Hacendado', 'mercadona', 6, 630);
const alternative = offer(2, 'Leche entera Milbona', 'lidl', 6, 570);

for (const width of [320, 1280]) test('comparación y confirmación a ' + width, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [], writes = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 1, email: 'demo@example.test', displayName: 'Demo', postalCode: '16002' };
  const list = { id: 9, name: 'Compra semanal', defaultStore: 'mercadona', createdBy: 1, memberCount: 1 };
  const searches = [];
  let mixed = false, fail = true, remembered = false, empty = false;
  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = json => route.fulfill({ headers, json });
    if (pathname === '/api/auth/login') return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });
    if (pathname === '/api/me') return send(me);
    if (pathname.endsWith('/catalog/search')) {
      const params = new URL(req.url()).searchParams;
      searches.push([params.get('q'), params.get('store')]);
      return send({ items: [alternative.product], total: 1 });
    }
    if (pathname.endsWith('/comparison/preference')) {
      assert.equal(req.method(), 'PUT');
      remembered = req.postDataJSON().targetId === 2;
      return route.fulfill({ status: 204, headers });
    }
    if (pathname.endsWith('/comparison/preview')) {
      if (fail) { fail = false; return route.fulfill({ status: 503, headers, body: 'Downloading' }); }
      if (empty) return send({ lines: [] });
      const { choices } = req.postDataJSON();
      const exclude = choices[3] === 0;
      if (mixed) return send({ ...list, lidlStore: 'Cuenca', revision: 'v2', compared: 2,
        originalCents: 1060, mercadonaCents: 1110, lidlCents: 1000, optimizedCents: 1000,
        lines: [{ itemId: 3, original, match: { status: 'equivalent', selected: alternative, alternatives: [alternative] } },
          { itemId: 5, original: offer(5, 'Aceite Lidl', 'lidl', 1, 430),
            match: { status: 'equivalent', selected: offer(6, 'Aceite Hacendado', 'mercadona', 1, 480), alternatives: [] } }] });
      return send({ ...list, lidlStore: 'Cuenca', revision: 'v1', compared: exclude ? 0 : 1,
        originalCents: exclude ? 0 : 630, mercadonaCents: exclude ? 0 : 630, lidlCents: exclude ? 0 : 570, optimizedCents: exclude ? 0 : 570,
        lines: [{ itemId: 3, original, remembered, match: { status: exclude ? 'excluded' : 'equivalent', selected: exclude ? null : alternative, alternatives: [alternative] } },
          { itemId: 4, original: offer(3, 'Aceite de oliva', 'mercadona', 1, 430), match: { status: 'missing', selected: null, alternatives: [] } }] });
    }
    if (pathname.endsWith('/comparison/apply')) {
      writes.push(req.postDataJSON());
      return send({ listId: 9, count: 1 });
    }
    if (pathname.endsWith('/members')) return send([{ ...me, userId: 1 }]);
    if (pathname.endsWith('/items')) return send([{ id: 3, state: 'active', product: original.product, quantity: 6, participantIds: [1], addedBy: 1 }]);
    if (pathname.endsWith('/lists/9')) return send(list);
    return send([]);
  });
  await page.goto(origin + '/lists/9/comparison?policy=standard');
  await page.locator('#login-email').fill(me.email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  const button = name => page.getByRole('button', { name, exact: true });
  await page.locator('mc-comparison mc-state button').click();
  await page.getByText(/1 de 2 comparados/).waitFor();
  await page.getByText('Lidl cuesta 0,60 € menos').waitFor();
  assert.equal(await page.locator('.details').count(), 0);
  await page.locator('summary').click();
  await page.getByText(/Ahorrarías 0,60/).waitFor();
  if (process.env.COMPARE_SCREENSHOTS) await page.screenshot({path: join(process.env.COMPARE_SCREENSHOTS, width + '.png')});
  assert.equal(await page.locator('mc-comparison .mc-page').evaluate(el => el.scrollWidth <= el.clientWidth), true);
  await page.locator('summary').click();
  const pair = page.locator('article mc-offer-pair');
  assert.deepEqual(await pair.locator('strong').allTextContents(), [original.product.name, alternative.product.name]);
  assert.equal(await pair.locator('.thumbnail').count(), 2);
  const [left, right] = await pair.locator('.offer').evaluateAll(offers => offers.map(o => o.getBoundingClientRect()));
  assert.equal(left.top, right.top);
  assert(left.right < right.left);
  await pair.locator('.thumbnail').last().click();
  await button('Cerrar imagen').click();
  const quick = button('Sustituir Leche entera Hacendado por Leche entera Milbona');
  await quick.click();
  await page.getByText('¿Sustituir en tu lista?').waitFor();
  assert.equal(await page.locator('article .details').count(), 0);
  assert.deepEqual(await page.locator('.mc-sheet mc-offer-pair strong').allTextContents(),
    [original.product.name, alternative.product.name]);
  await button('Cancelar').click();
  assert.equal(writes.length, 0);
  await button('Opciones').click();
  await page.getByLabel('Filtrar artículos').selectOption('missing');
  await page.getByText('Elegir alternativa en Lidl').waitFor();
  assert.equal(await page.locator('article').count(), 1);
  await page.locator('.tabs button').first().click();
  await page.locator('.row-toggle').click();
  await button('Cambiar alternativa').click();
  const remember = page.getByLabel('Recordar mi elección');
  assert(await remember.isChecked());
  await page.locator('.choice .thumbnail img').waitFor();
  await page.locator('.choice .thumbnail').click();
  await button('Cerrar imagen').click();
  assert.equal(remembered, false);
  await remember.uncheck();
  await button('Ninguno es equivalente').click();
  await page.getByText(/0 de 2 comparados/).waitFor();
  await button('Opciones').click();
  await button('Actualizar').click();
  await button('Crear otra lista').click();
  await button('Compra optimizada').click();
  await page.getByText(/los artículos pendientes/i).waitFor();
  await button('Cancelar').click();
  assert.equal(writes.length, 0);
  await page.locator('.tabs button').first().click();
  await page.locator('.row-toggle').click();
  await button('Seleccionar varios').click();
  await button('Sustituir selección (1)').click();
  await button('Confirmar').click();
  await page.waitForURL(origin + '/lists/9');
  assert.deepEqual(writes.map(r => [r.action, r.selected]), [['replace', [3]]]);
  await button('Comparar precios').click();
  await page.locator('.row-toggle').click();
  await button('Cambiar alternativa').click();
  assert(await remember.isChecked());
  const query = page.getByPlaceholder('Buscar en Lidl');
  await query.fill('lec');
  await Promise.all([
    page.waitForResponse(r => new URL(r.url()).searchParams.get('q') === 'Leche'),
    page.locator('.completion').click(),
  ]);
  await page.getByText(/1 resultado/).waitFor();
  assert.deepEqual(searches, [['lec', 'lidl'], ['Leche', 'lidl']]);
  assert(await page.locator('.choice .thumbnail img').evaluate(img => img.naturalWidth > 0));
  await button('Limpiar búsqueda').click();
  await page.getByText(/Alternativas sugeridas/).waitFor();
  await page.locator('.pick').first().click();
  await page.getByText('Equivalente · Guardado').waitFor();
  assert.equal(remembered, true);
  await button('Crear otra lista').click();
  await button('Solo Lidl').click();
  await page.getByText(/Se omite 1 artículo/).waitFor();
  await button('Confirmar').click();
  await page.waitForURL(origin + '/lists/9');
  assert.equal(writes[1].action, 'lidl');
  mixed = true;
  await button('Comparar precios').click();
  await page.getByText('Cuesta 0,50 € más').waitFor();
  assert.deepEqual(await pair.last().locator('strong').allTextContents(), ['Aceite Lidl', 'Aceite Hacendado']);
  await page.locator('.row-toggle').first().click();
  await button('Seleccionar varios').click();
  await button('Seleccionar Aceite Lidl').click();
  await button('Sustituir selección (2)').click();
  await page.getByText(/Se modificarán 2 artículos/).waitFor();
  await button('Cancelar').click();
  await button('Seleccionar Aceite Lidl').click();
  await button('Seleccionar Leche entera Hacendado').click();
  await button('Sustituir Aceite Lidl por Aceite Hacendado').click();
  await button('Confirmar').click();
  await page.waitForURL(origin + '/lists/9');
  assert.deepEqual(writes[2], { action: 'replace', revision: 'v2', options: { policy: 'standard', choices: {} }, selected: [5] });
  empty = true;
  await button('Comparar precios').click();
  await page.getByText('Añade artículos activos para comparar tu compra.').waitFor();
  assert.deepEqual(errors, []);
});
