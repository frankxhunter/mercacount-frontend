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
  'access-control-allow-methods': 'GET, POST, PATCH',
};
for (const width of [320, 1280]) test('tiendas a ' + width, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [], writes = [], listWrites = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 1, email: 'demo@example.test', displayName: 'Demo', postalCode: '08204' };
  const list = { id: 9, name: 'Compra semanal', defaultStore: 'both', createdBy: 1, memberCount: 1 };
  const searches = [];

  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = json => route.fulfill({ headers, json });
    if (pathname === '/api/auth/login') return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });
    if (pathname === '/api/me') {
      if (req.method() === 'PATCH') {
        writes.push(req.postDataJSON());
        Object.assign(me, req.postDataJSON());
      }
      return send(me);
    }
    if (pathname.endsWith('/catalog/branches')) {
      const store = new URL(req.url()).searchParams.get('store');
      if (store === 'dia' || store === 'carrefour') {
        return send({ automatic: store === 'dia' ? 'n3149672982' : null, branches: [store === 'dia'
          ? { code: 'n3149672982', name: 'Sabadell · Carrer de Fontanella, 51', distanceKm: 0.3, locality: 'Sabadell', postalCode: '08204' }
          : { code: 'n11433029546', name: 'Manresa · Cerca de Carrer del Ginjoler', locality: 'Manresa', postalCode: '08242' }
        ] });
      }
      if (new URL(req.url()).searchParams.get('store') === 'mercadona') {
        return send({ automatic: 'n3181147323', branches: [
          { code: 'n3181147323', name: 'Sabadell · Carrer de Josep Comas, 131', locality: 'Sabadell', postalCode: '08204', distanceKm: 0.6 },
          { code: 'n6760370750', name: 'Sabadell · Centre Comercial Via Sabadell', locality: 'Sabadell', postalCode: '08205', distanceKm: 1.8 },
        ] });
      }
      return send({ automatic: 'ES0573', branches: [
        { code: 'ES0243', name: 'Sabadell-Can Feu', address: 'Av. Can Feu', postalCode: '08205', distanceKm: 1.2 },
        { code: 'ES2014', name: 'Sabadell-Passeig Comerç', postalCode: '08203', distanceKm: 1.6 },
        { code: 'ES0573', name: 'Cuenca', postalCode: '16002' },
      ] });
    }
    if (pathname.endsWith('/catalog/search')) {
      const params = new URL(req.url()).searchParams;
      searches.push({ q: params.get('q'), store: params.get('store') });
      return send({ items: [], total: 0, lidlStore: me.lidlStoreCode ? 'Sabadell-Can Feu' : 'Cuenca (referencia)' });
    }
    if (pathname.endsWith('/members')) return send([{ ...me, userId: 1 }]);
    if (pathname.endsWith('/lists/9') && req.method() === 'PATCH') {
      listWrites.push(req.postDataJSON());
      Object.assign(list, req.postDataJSON());
      return send(list);
    }
    if (pathname.endsWith('/lists/9')) return send(list);
    return send([]);
  });
  await page.goto(origin + "/login");
  await page.locator('#login-email').fill(me.email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  await page.waitForURL(origin + '/lists');
  await page.goto(origin + "/lists/9/add");
  await page.locator('mc-segment').waitFor();
  assert.equal(await page.locator('mc-branch-picker').count(), 0);
  assert.equal(await page.locator('mc-segment').count(), 1);
  await Promise.all([
    page.waitForResponse(r => r.url().includes('/catalog/search') && new URL(r.url()).searchParams.get('q') === 'ajo troceado'),
    page.locator('mc-catalog-search input').fill('ajo troceado'),
  ]);
  await page.getByText('Mercadona y Lidl', { exact: false }).waitFor();
  assert.deepEqual(searches.at(-1), { q: 'ajo troceado', store: 'both' });
  await Promise.all([
    page.waitForResponse(r => r.url().includes('/catalog/search') && new URL(r.url()).searchParams.get('store') === 'lidl'),
    page.locator('mc-segment ion-segment-button', { hasText: 'Lidl' }).click(),
  ]);
  assert.deepEqual(searches.at(-1), { q: 'ajo troceado', store: 'lidl' });
  assert.equal(await page.locator('mc-branch-picker').count(), 0);
  assert.deepEqual(listWrites, []);
  await page.goto(origin + '/lists/9');
  await page.locator('.mc-link', { hasText: 'Mercadona y Lidl' }).click();
  const fields = page.locator('.zone-fields');
  await fields.waitFor();
  assert.equal(await fields.getByRole('button', { name: 'Personalizar tiendas' }).count(), 0);
  assert.equal(await fields.getByRole('button', { name: 'Usar perfil' }).count(), 0);
  const picker = fields.locator('mc-branch-picker[store="lidl"]');
  const mercadona = fields.locator('mc-branch-picker[store="mercadona"]');
  await mercadona.getByText('Carrer de Josep Comas', { exact: false }).waitFor();
  await picker.getByText('Cuenca (referencia)').waitFor();
  await picker.locator('.toggle').click();
  assert.match(await picker.locator('.options button').first().innerText(), /Can Feu/);
  await picker.locator('input').fill('comerc');
  assert.equal(await picker.locator('.options button').count(), 1);
  await picker.locator('input').fill('08205');
  await picker.locator('.options button').click();
  await picker.locator('.toggle').getByText('Sabadell-Can Feu').waitFor();
  await mercadona.locator('.toggle').click();
  await mercadona.getByText('Centre Comercial Via Sabadell').click();
  await mercadona.locator('.toggle').getByText('Centre Comercial Via Sabadell').waitFor();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await fields.waitFor({ state: 'hidden' });
  assert.deepEqual(listWrites, [{ defaultStore: 'both', zone: { postalCode: '08204', lidlStoreCode: 'ES0243', mercadonaStoreCode: 'n6760370750' } }]);
  await page.goto(origin + "/lists/9/add");
  await page.locator('mc-segment').waitFor();
  assert.equal(await page.locator('mc-branch-picker').count(), 0);
  assert.equal(await page.locator('mc-segment').count(), 1);
  await page.getByText('Mercadona y Lidl · 08204', { exact: false }).waitFor();
  await page.goto(origin + '/profile');
  await page.getByText('Ubicación y tiendas', { exact: true }).click();
  const profileLidl = page.locator('mc-branch-picker[store="lidl"]');
  const profileMercadona = page.locator('mc-branch-picker[store="mercadona"]');
  await profileMercadona.locator('.toggle').click();
  await profileMercadona.getByText('Centre Comercial Via Sabadell').click();
  await profileMercadona.locator('.toggle').getByText('Centre Comercial Via Sabadell').waitFor();
  await profileMercadona.locator('.toggle').click();
  await profileMercadona.locator('.auto').click();
  await profileMercadona.getByText('Carrer de Josep Comas, 131').waitFor();
  assert.ok(await page.locator('mc-branch-picker').first().evaluate(el => el.scrollWidth <= el.clientWidth));
  await profileLidl.locator('.toggle').click();
  await profileLidl.getByText('Sabadell-Can Feu').click();
  await profileLidl.locator('.toggle').getByText('Sabadell-Can Feu').waitFor();
  assert.equal(await page.locator('#pc').inputValue(), '08204');
  await profileLidl.locator('.toggle').click();
  await profileLidl.locator('.auto').click();
  await profileLidl.getByText('Cuenca (referencia)').waitFor();
  assert.deepEqual(writes, [{ mercadonaStoreCode: 'n6760370750' }, { mercadonaStoreCode: '' }, { lidlStoreCode: 'ES0243' }, { lidlStoreCode: '' }]);
  for (const [store, code] of [['dia', 'n3149672982'], ['carrefour', 'n11433029546']]) {
    const branch = page.locator('mc-branch-picker[store="' + store + '"]');
    if (store === 'dia') {
      await branch.locator('.toggle').getByText(/08204 · ≈ 0,3 km/).waitFor();
    }
    await branch.locator('.toggle').click();
    await branch.locator('.options button').first().click();
    await branch.locator('dialog').waitFor({ state: 'hidden' });
    assert.deepEqual(writes.at(-1), { [store + 'StoreCode']: code });
    await branch.locator('.toggle').click();
    await branch.locator('.auto').click();
    await branch.locator('dialog').waitFor({ state: 'hidden' });
    assert.deepEqual(writes.at(-1), { [store + 'StoreCode']: '' });
  }
  assert.deepEqual(errors, []);
});
