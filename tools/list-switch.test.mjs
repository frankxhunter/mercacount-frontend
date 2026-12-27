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
test('el panel lateral cambia el detalle y los artículos de la lista', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 1, email: 'demo@example.test', displayName: 'Demo', postalCode: '16002', lidlStoreCode: 'ES0573' };
  const lists = ['Casa', 'Viaje', 'Familia'].map((name, id) => ({
    id: id + 1, name, defaultStore: 'mercadona', createdBy: 1, memberCount: 1,
  }));
  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const send = json => route.fulfill({ headers, json });
    if (pathname === '/api/auth/login') return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });
    if (pathname === '/api/me') return send(me);
    if (pathname === '/api/lists') return send(lists);
    if (pathname.endsWith('/members')) return send([{ ...me, userId: 1 }]);
    const list = lists.find(l => pathname === '/api/lists/' + l.id);
    if (list) return send(list);
    const match = pathname.match(/^\/api\/lists\/(\d+)\/items$/);
    if (match) {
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

  for (const { id, name } of [...lists, lists[0]]) {
    await page.locator('aside mc-card-row').filter({ hasText: name }).click();
    await page.waitForURL(origin + '/lists/' + id);
    await page.locator('aside mc-card-row.active').filter({ hasText: name }).waitFor();
    await page.locator('main h1.mc-list-title:visible').filter({ hasText: name }).waitFor();
    await page.locator('main').getByText('Producto ' + id, { exact: true }).waitFor();
  }
  assert.deepEqual(errors, []);
});
