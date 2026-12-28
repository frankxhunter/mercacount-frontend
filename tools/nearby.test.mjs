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
for (const width of [320, 1280]) test('tiendas cercanas a ' + width, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [], writes = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 1, email: 'demo@example.test', displayName: 'Demo', postalCode: '16002', lidlStoreCode: 'ES0573' };

  const list = { id: 9, name: 'Compra', defaultStore: 'both', memberCount: 1, zone: { postalCode: '08203' } };
  const searches = [];
  const product = { id: 14, externalId: 'rice', name: 'Arroz vaporizado', packaging: '1 kg', unitPriceCents: 139 };
  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = json => route.fulfill({ headers, json });
    if (pathname === '/api/auth/login') return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });

    if (pathname === '/api/me') return send(me);
    const params = new URL(req.url()).searchParams;
    const store = params.get('store');
    if (pathname.endsWith('/catalog/search')) {
      const q = params.get('q');
      const items = q && q !== 'sin resultados' ? [{ ...product, id: 1, externalId: 'long', name: 'Arroz largo',
        store: store === 'both' ? 'mercadona' : store, related: q !== 'arroz' }] : [];
      const nearbyFavorites = q === 'arroz' && store === 'both' ? [{
        product: { ...product, store: 'lidl', favorite: true }, nearbyName: 'Can Feu', nearbyCode: 'ES0243', distanceKm: 1.8
      }] : [];
      return send({ items, total: items.length, nearbyFavorites });
    }
    if (pathname.endsWith('/catalog/nearby')) {
      searches.push([store, params.get('q'), params.get('listId')]);
      return send({ items: [{ product: { ...product, store }, nearbyCode: store === 'lidl' ? 'ES0243' : 'n6760370750',
        nearbyName: 'Can Feu', distanceKm: 1.8 }], partial: false, pending: false });
    }
    if (pathname.endsWith('/items') && req.method() === 'POST') {
      writes.push(req.postDataJSON());
      return send({ id: 5, product });
    }
    if (pathname.endsWith('/members')) return send([{ ...me, userId: 1 }]);
    if (pathname.endsWith('/lists/9')) return send(list);
    return send([]);
  });
  await page.goto(origin + "/login");
  await page.locator('#login-email').fill(me.email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  await page.waitForURL(origin + '/lists');

  await page.goto(origin + '/lists/9/add');
  const input = page.locator('input[name=q]');
  for (const store of ['lidl', 'mercadona']) {
    await page.locator('mc-segment').first().locator('ion-segment-button').filter({ hasText: new RegExp(store, 'i') }).click();
    await input.fill('arroz');
    const manual = page.getByRole('button', {name:'Buscar también en otras tiendas cercanas'});
    await manual.waitFor();
    assert.equal(searches.length, writes.length * 2);
    await manual.click();
    await page.locator('.nearby mc-card-row').waitFor();
    assert.deepEqual(searches.at(-1), [store, 'arroz', '9']);
    await input.fill('arroz vaporizado');
    await page.locator('.nearby mc-card-row').click();
    assert.deepEqual(searches.at(-1), [store, 'arroz vaporizado', '9']);
    await page.getByText(/Precio de referencia de Can Feu/).waitFor();
    await page.locator('.mc-btn-primary:visible').click();
    await page.waitForFunction(() => document.querySelector('input[name=q]').value === '');
    assert.equal(writes.at(-1).nearbyCode, store === 'lidl' ? 'ES0243' : 'n6760370750');
    assert.equal(writes.at(-1).productId, 14);
  }
  await page.locator('mc-segment').first().locator('ion-segment-button').filter({ hasText: 'Ambas' }).click();
  await input.fill('arroz');
  await page.getByRole('button', {name:'Buscar también en otras tiendas cercanas'}).waitFor();
  const top = page.locator('mc-card-row').first();
  await top.locator('[aria-label="Favorito"]').waitFor();
  assert.match(await top.innerText(), /Can Feu/);
  assert.equal(await page.getByText('Arroz vaporizado', {exact:true}).count(), 1);
  assert.deepEqual(searches.at(-1), ['lidl', 'arroz', '9']);
  await input.fill('sin resultados');
  await page.locator('.nearby mc-card-row').waitFor();
  assert.deepEqual(searches.at(-1), ['both', 'sin resultados', '9']);
  assert.deepEqual(errors, []);
});
