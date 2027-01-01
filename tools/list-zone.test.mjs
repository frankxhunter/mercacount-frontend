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
for (const width of [320, 1280]) test('zona de viaje a ' + width, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [], writes = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 1, email: 'demo@example.test', displayName: 'Demo', postalCode: '16002', lidlStoreCode: 'ES0573' };
  const list = { id: 9, name: 'Compra semanal', defaultStore: 'both', createdBy: 1, memberCount: 1 };
  const searches = [];
  const thumbnail = await page.screenshot({ type: 'jpeg', clip: { x: 0, y: 0, width: 10, height: 10 } });
  const products = ['carrefour', 'dia'].map((store, id) => ({ id: id + 1, store, imageUrl: 'https://blocked.test/' + store, name: 'Arroz ' + store, unitPriceCents: 130 }));

  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = json => route.fulfill({ headers, json });
    if (pathname === '/api/auth/login') return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });
    if (pathname === '/api/lists' && req.method() === 'POST') {
      Object.assign(list, req.postDataJSON());
      return send(list);
    }
    if (pathname.endsWith('/lists/9') && req.method() === 'PATCH') {
      Object.assign(list, req.postDataJSON());
      if (!list.zone?.postalCode) list.zone = null;
      return send(list);
    }
    if (pathname.endsWith('/invitations')) return send(req.method() === 'GET' ? [] : { link: origin });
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
        return send({ automatic: null, branches: [store === 'dia'
          ? { code: 'n3149672982', name: 'Sabadell · Carrer de Fontanella, 51', locality: 'Sabadell', postalCode: '08204' }
          : { code: 'n11433029546', name: 'Manresa · Cerca de Carrer del Ginjoler', locality: 'Manresa', postalCode: '08242' }
        ] });
      }
      assert.ok(['08204', '16002'].includes(new URL(req.url()).searchParams.get('postalCode')));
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
    if (pathname.endsWith('/catalog/nearby')) errors.push('Unexpected nearby search');
    if (pathname.endsWith('/items')) return send(products.filter(p => list.defaultStore.includes(p.store))
      .map(product => ({ id: product.id, product, quantity: 1, state: 'active' })));
    if (pathname.endsWith('/catalog/images')) {
      assert.equal(req.headers().authorization, 'Bearer test');
      const ids = new URL(req.url()).searchParams.get('ids').split(',');
      return send(width === 320 ? {} : Object.fromEntries(ids.map(id => [id, 'data:image/jpeg;base64,' + thumbnail.toString('base64')])));
    }
    if (pathname.endsWith('/catalog/search')) {
      const params = new URL(req.url()).searchParams;
      if (params.get('q') === 'arroz') {
        const items = products.filter(p => p.store === params.get('store'));
        return send({ items, total: items.length });
      }
      searches.push(new URL(req.url()).searchParams.get('listId'));
      return send({ items: [], total: 0, lidlStore: me.lidlStoreCode ? 'Sabadell-Can Feu' : 'Cuenca (referencia)' });
    }
    if (pathname.endsWith('/members')) return send([{ ...me, userId: 1 }]);
    if (pathname.endsWith('/lists/9')) return send(list);
    return send([]);
  });
  let lookups = 0;
  await page.route('https://www.cartociudad.es/**', route => {
    lookups++;
    const url = new URL(route.request().url());
    assert.equal(url.searchParams.get('lat'), '41.5401');
    assert.equal(url.searchParams.get('lon'), '2.1235');
    assert.equal(route.request().headers().authorization, undefined);
    return route.fulfill({ headers, json: { postalCode: lookups === 1 ? '00000' : '08204' } });
  });
  await page.context().setGeolocation({ latitude: 41.54012, longitude: 2.12348 });
  await page.context().grantPermissions([], { origin });
  await page.goto(origin + "/login");
  await page.locator('#login-email').fill(me.email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  await page.waitForURL(origin + '/lists');
  await page.goto(origin + '/lists/new');
  const postal = page.locator('#list-postal');
  await page.getByLabel('Nombre de la lista').fill('Viaje');
  assert.equal(await postal.inputValue(), '16002');
  await postal.fill('08');
  const create = page.getByRole('button', { name: 'Crear lista' });
  assert.equal(await create.isDisabled(), true);
  const locate = page.getByRole('button', { name: 'Usar mi ubicación' });
  await locate.locator('ion-icon svg').waitFor();
  assert.equal((await locate.textContent()).trim(), '');
  const field = await postal.boundingBox();
  const button = await locate.boundingBox();
  assert.ok(button.x >= field.x + field.width - 52 && button.x + button.width <= field.x + field.width);
  assert.ok(button.y >= field.y && button.y + button.height <= field.y + field.height);
  await locate.click();
  await page.getByText('Sin permiso de ubicación.', { exact: false }).waitFor();
  assert.equal(lookups, 0);
  assert.equal(await postal.inputValue(), '08');
  await page.context().grantPermissions(['geolocation'], { origin });
  await locate.click();
  await page.getByText('No se pudo detectar', { exact: false }).waitFor();
  assert.equal(await postal.inputValue(), '08');
  await locate.click();
  await page.waitForFunction(() => document.querySelector('#list-postal').value === '08204');
  assert.equal(list.zone, undefined);
  const lidl = page.locator('mc-branch-picker[store="lidl"]');
  await lidl.locator('.toggle').click();
  await lidl.getByText('Sabadell-Can Feu').click();
  await create.click();
  await page.waitForURL(origin + '/lists/9/invite');
  assert.deepEqual(list.zone, { postalCode: '08204', lidlStoreCode: 'ES0243' });
  await page.goto(origin + '/lists/9/add');
  await page.locator('mc-segment').waitFor();
  assert.equal(await page.locator('mc-branch-picker').count(), 0);
  assert.equal(await page.locator('mc-segment').count(), 1);
  await page.getByText('Mercadona y Lidl · 08204', { exact: false }).waitFor();
  assert.ok(searches.length && searches.every(id => id === '9'));
  await page.goto(origin + '/lists/9');
  await page.getByRole('button', { name: /Mercadona y Lidl · 08204/ }).click();
  const lidlEditor = page.locator('.zone-fields mc-branch-picker[store="lidl"]');
  const resolved = page.waitForResponse(response => response.url().startsWith("https://www.cartociudad.es/"));
  await locate.click();
  await resolved;
  await locate.waitFor();
  assert.equal(lookups, 3);
  await lidlEditor.getByText('Sabadell-Can Feu').click();
  await lidlEditor.locator('.options').getByText('Sabadell-Passeig Comerç').click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  assert.equal(list.zone.lidlStoreCode, 'ES2014');
  await page.getByRole('button', { name: /Mercadona y Lidl · 08204/ }).click();
  const fields = page.locator('.zone-fields');
  await fields.waitFor();
  assert.ok(await fields.evaluate(el => el.scrollHeight <= el.clientHeight));
  await fields.locator('mc-branch-picker').first().locator('.toggle').click();
  const search = page.locator('dialog[open] input');
  await search.fill('sin resultados xx');
  await page.getByText('Sin coincidencias.', {exact:false}).waitFor();
  await page.getByRole('button', {name:'Volver', exact:true}).click();
  assert.equal(await page.getByRole('button', { name: 'Usar perfil' }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Personalizar tiendas' }).count(), 0);
  await fields.getByText('Código postal y tiendas de esta lista.', {exact:false}).waitFor();
  await fields.locator('#list-postal').fill('16002');
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await postal.waitFor({ state: 'hidden' });
  assert.deepEqual(list.zone, { postalCode: '16002' });
  await page.getByRole('button', { name: /16002/ }).click();
  const selector = page.locator('mc-store-selector');
  await selector.getByText('Dia').click();
  await selector.getByText('Carrefour').click();
  await fields.locator('mc-branch-picker').nth(3).waitFor();
  assert.equal(await fields.locator('mc-branch-picker').count(), 4);
  for (const store of ['dia', 'carrefour']) {
    const branch = fields.locator('mc-branch-picker[store="' + store + '"]');
    await branch.locator('.toggle').click();
    await branch.locator('.options button').first().click();
  }
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await postal.waitFor({ state: 'hidden' });
  assert.equal(list.defaultStore, 'mercadona,lidl,carrefour,dia');
  assert.equal(list.zone.diaStoreCode, 'n3149672982');
  assert.equal(list.zone.carrefourStoreCode, 'n11433029546');
  await page.goto(origin + '/lists/9/add');
  await page.getByRole('link', {name:'Precios de referencia vía ORDO'}).waitFor();
  const segment = page.locator('mc-segment');
  for (const product of products) {
    await segment.locator('ion-segment-button:has(img[alt="' + (product.store === 'carrefour' ? 'Carrefour' : 'Dia') + '"])').click();
    await page.locator('input[name=q]').fill('arroz');
    const row = page.locator('mc-card-row').filter({ hasText: product.name });
    if (width === 320) assert.equal(await row.locator('mc-tile .initial').textContent(), 'A');
    else {
      const photo = row.locator('mc-tile .thumbnail img[src^="data:image/jpeg"]');
      await photo.waitFor();
      assert.equal(await photo.evaluate(async img => { await img.decode(); return img.naturalWidth; }), 10);
    }
    assert.ok((await row.locator('mc-tile .store-logo').getAttribute('src')).includes(product.store));
    assert.equal(await page.locator('.nearby').count(), 0);
    assert.ok(await segment.evaluate(el => el.scrollWidth <= el.clientWidth));
  }
  list.defaultStore = 'mercadona,carrefour,dia';
  products.push({ id: 3, store: 'mercadona', consultedAt: new Date().toISOString(), name: 'Leche sin precio', unitPriceCents: 0 });
  products.push({ id: 4, store: 'mercadona', consultedAt: new Date().toISOString(), name: 'Pan con precio', unitPriceCents: 150 });
  await page.goto(origin + '/lists/9/checkout');
  for (const product of products) await page.getByLabel('Precio en euros de ' + product.name).fill('1,25');
  assert.deepEqual(writes, []);
  await page.goto(origin + '/profile');
  await page.getByText('Ubicación y tiendas', { exact: true }).click();
  await page.locator('#pc').waitFor();
  assert.equal(await page.locator('#pc').inputValue(), '16002');
  const saved = page.waitForResponse(r => r.url().endsWith('/api/me') && r.request().method() === 'PATCH');
  await locate.click();
  await saved;
  assert.equal(await page.locator('#pc').inputValue(), '08204');
  assert.deepEqual(writes, [{ postalCode: '08204' }]);
  assert.equal(list.zone.postalCode, '16002');
  assert.deepEqual(errors, []);
});
