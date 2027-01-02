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
for (const width of [320, 1280]) test('primeros pasos en la primera lista a ' + width, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 1, email: 'demo@example.test', displayName: 'Demo', postalCode: '16002', lidlStoreCode: 'ES0573' };
  const lists = [];
  let purchased = false, added = false;
  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = json => route.fulfill({ headers, json });
    if (pathname === '/api/auth/login') return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });
    if (pathname === '/api/me') return send(me);
    if (pathname === '/api/lists' && req.method() === 'POST') {
      lists.push({ ...req.postDataJSON(), id: 1, createdBy: 1, memberCount: 1 });
      return send(lists[0]);
    }
    if (pathname.endsWith('/invitations')) return send([{ link: origin, code: 'ABC', expiresAt: '2099-12-01' }]);
    if (pathname.endsWith('/orders')) return send(purchased ? [{ id: 1 }] : []);
    if (pathname === '/api/lists') return send(lists);
    if (pathname.endsWith('/members')) return send([{ ...me, userId: 1 }]);
    const list = lists.find(l => pathname === '/api/lists/' + l.id);
    if (list) return send(list);
    const match = pathname.match(/^\/api\/lists\/(\d+)\/items$/);
    if (match && added) {
      const id = Number(match[1]);
      const product = { id, name: 'Producto ' + id, store: 'mercadona', unitPriceCents: 100 };
      return send([{ id, state: 'active', product, quantity: 1, participantIds: [1], addedBy: 1 }]);
    }
    return send([]);
  });
  await page.goto(origin + "/login");
  await page.locator('#login-email').fill(me.email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  await page.waitForURL(origin + '/lists');

  if (width === 320) await page.locator('mc-lists-panel .mc-btn-primary').click();
  else await page.goto(origin + '/lists/new');
  await page.getByLabel('Nombre de la lista').fill('Casa');
  await page.locator('mc-new-list-page .mc-btn-primary').click();
  await page.getByRole('button', { name: 'Ir a la lista' }).click();
  const guide = page.locator('mc-first-steps');
  await guide.getByText('Primeros pasos · 1 de 4').click();
  assert.equal(await guide.getByText('Añadir el primer producto').getAttribute('href'), '/lists/1/add');
  assert.equal(await guide.getByText('Invitar a alguien (opcional)').getAttribute('href'), '/lists/1/members');
  added = true;
  await page.reload();
  await guide.getByText('Primeros pasos · 2 de 4').click();
  assert.equal(await guide.getByText('Completar la primera compra').getAttribute('href'), '/lists/1/checkout');
  await guide.getByText('Abrir el comparador').click();
  await page.waitForURL(origin + '/lists/1/comparison');
  await page.goto(origin + '/lists/1');
  await guide.getByText('Primeros pasos · 3 de 4').click();
  if (width === 320) await guide.getByText('Descartar guía').click();
  else purchased = true;
  await page.reload();
  await page.getByText('Producto 1', { exact: true }).waitFor();
  await page.waitForFunction(() => localStorage.getItem('mc.profile.1.firstSteps') === 'done');
  assert.equal(await guide.locator('details').count(), 0);
  assert.deepEqual(errors, []);
});
