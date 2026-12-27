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
    if (pathname.endsWith('/catalog/search')) {
      searches.push(new URL(req.url()).searchParams.get('listId'));
      return send({ items: [], total: 0, lidlStore: me.lidlStoreCode ? 'Sabadell-Can Feu' : 'Cuenca (referencia)' });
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
  await page.goto(origin + '/lists/new');
  const postal = page.locator('#list-postal');
  await page.getByLabel('Nombre de la lista').fill('Viaje');
  assert.equal(await postal.inputValue(), '16002');
  await postal.fill('08');
  const create = page.getByRole('button', { name: 'Crear lista' });
  assert.equal(await create.isDisabled(), true);
  await postal.fill('08204');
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
  await page.getByRole('button', { name: /08204/ }).click();
  const lidlEditor = page.locator('.zone-fields mc-branch-picker[store="lidl"]');
  await lidlEditor.getByText('Sabadell-Can Feu').click();
  await lidlEditor.locator('.options').getByText('Sabadell-Passeig Comerç').click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  assert.equal(list.zone.lidlStoreCode, 'ES2014');
  await page.getByRole('button', { name: /08204/ }).click();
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
  assert.deepEqual(writes, []);
  assert.deepEqual(errors, []);
});
