// Tras npm run build:prod, ejecutar con node --test tools/mcp-ui.test.mjs y Playwright instalado.
import assert from 'node:assert/strict';
import test from 'node:test';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'https://app.test';
const dir = resolve('dist/mercacount/browser');
const id = '659447cc-9a7f-4e19-b0d3-c2b57e92f126';
const email = 'demo@example.test';
const headers = {
  'access-control-allow-origin': origin,
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'Content-Type, Authorization',
  'access-control-allow-methods': 'GET, POST, PUT, DELETE',
};

test('login, permisos mínimos, consentimiento, aprobación y revocación independiente', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const app = { clientName: 'Demo', clientId: 'demo', scopes: ['lists:read', 'cart:read', 'cart:write', 'lists:write'] };
  let requested = ['lists:read', 'lists:write'];
  const status = { active: false, mercacount: false, mercadona: false, applications: [{ ...app, id }], oauthEnabled: true, writeEnabled: true };
  const posts = [];
  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') {
      return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    }
    if (hostname === 'client.test') return route.fulfill({ body: 'OK' });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (pathname === '/api/auth/login') {
      return route.fulfill({ json: { token: 'test', refreshToken: 'test-refresh', email }, headers });
    }
    if (req.headers().authorization !== 'Bearer test') return route.abort();
    if (req.method() === 'POST') posts.push(req.postDataJSON());
    if (pathname === '/api/me/mcp/consent/ref') {
      return route.fulfill({ json: req.method() === 'POST' ? { redirectUrl: 'https://client.test/ok' } : { ...app, email, scopes: requested }, headers });
    }
    if (pathname === '/api/me/mcp/list-proposals/' + id) {
      return route.fulfill({ json: {
        proposalId: id, clientName: 'Demo', listName: 'Familia', listId: 1, expiresAt: new Date(Date.now() + 300000).toISOString(),
        changes: [{ name: 'Tomate', packaging: '400 g', current: 1, quantity: 2, participants: ['Tú', 'Ana'], recipeAmount: '600 g' },
          { name: 'Pasta', current: 0, quantity: 1, participants: ['Tú', 'Ana'] },
          { name: 'Café', current: 0, quantity: 1, participants: ['Tú'] }],
        covered: [{ name: 'Leche', current: 1, participants: ['Tú'] }], skipped: ['Aceite en casa'], additionalCents: 120,
        status: req.method() === 'POST' ? (req.postDataJSON().approved ? 'applied' : 'cancelled') : 'pending',
      }, headers });
    }
    if (pathname === '/api/me/mcp/proposals/' + id) {
      if (req.method() === 'POST') return route.fulfill({ status: 204, headers });
      return route.fulfill({ json: {
        previewId: id, clientName: 'Demo', listId: 1, expiresAt: new Date(Date.now() + 300000).toISOString(),
        changes: [{ name: 'Arroz', current: 1, add: 2, quantity: 3 }], covered: [], skipped: [],
      }, headers });
    }
    if (pathname === '/api/me/mcp/mercacount' && req.method() === 'PUT') status.mercacount = true;
    if (pathname === '/api/me/mcp/applications/' + id && req.method() === 'DELETE') status.applications = [];
    return route.fulfill({ json: status, headers });
  });

  await page.goto(origin + '/register');
  await page.locator('#reg-email').fill(email);
  await page.locator('#reg-password').fill('Test1234!');
  await page.context().route('https://mercacount.app/**', route => route.fulfill({ body: 'Ayuda' }));
  for (const path of ['privacy', 'terms']) {
    const popup = page.waitForEvent('popup');
    await page.locator('a[href="https://mercacount.app/' + path + '"]').click();
    const tab = await popup;
    assert.equal(tab.url(), 'https://mercacount.app/' + path);
    assert.equal(await tab.evaluate(() => window.opener), null);
    await tab.close();
    assert.equal(await page.locator('#reg-email').inputValue(), email);
    assert.equal(await page.locator('#reg-password').inputValue(), 'Test1234!');
  }
  await page.goto(origin + '/profile/integrations/mcp');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  await page.waitForURL(origin + '/profile/integrations/mcp');
  await page.locator('a[href="https://mercacount.app/help/mcp"]').waitFor();
  await page.evaluate(() => localStorage.clear());
  await page.goto(origin + '/oauth/consent/ref');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill('Test1234!');
  await page.locator('#login-password').press('Enter');
  const controls = page.getByRole('checkbox');
  await controls.first().waitFor();
  await page.getByText(/añadir y quitar artículos sin otra confirmación/).waitFor();
  assert(await controls.first().isChecked());
  assert.equal(await controls.count(), 2);
  assert(await controls.nth(1).isChecked());
  const button = name => page.getByRole('button', { name, exact: true });
  await button('Autorizar acceso').click();
  await page.waitForURL('https://client.test/ok');
  assert.deepEqual(posts.shift(), { approved: true, scopes: ['lists:read', 'lists:write'] });

  requested = app.scopes;
  await page.goto(origin + '/oauth/consent/ref');
  await controls.first().waitFor();
  assert(!(await controls.nth(1).isChecked()));
  assert(await controls.nth(2).isDisabled());
  assert(await controls.nth(3).isChecked());
  await controls.first().uncheck();
  await controls.nth(3).filter({ visible: true }).waitFor();
  assert(await controls.nth(3).isDisabled());
  assert(!(await controls.nth(3).isChecked()));
  await controls.first().check();
  await controls.nth(1).check();
  await controls.nth(2).check();
  await controls.nth(1).uncheck();
  await page.locator("input[type=checkbox]:disabled").waitFor();
  assert(!(await controls.nth(2).isChecked()));
  await button('Autorizar acceso').click();
  await page.waitForURL('https://client.test/ok');
  assert.deepEqual(posts.shift(), { approved: true, scopes: ['lists:read'] });

  await page.goto(origin + '/oauth/consent/ref');
  await button('Cancelar').click();
  await page.waitForURL('https://client.test/ok');
  assert.deepEqual(posts.shift(), { approved: false, scopes: [] });

  for (const approved of [true, false]) {
    await page.goto(origin + '/profile/integrations/mcp/list-proposals/' + id);
    await page.getByText('Familia').waitFor();
    await page.getByText(/Tomate/).waitFor();
    await page.getByText('Reparto · Tú, Ana', { exact: true }).waitFor();
    await page.getByText('Reparto · Tú', { exact: true }).waitFor();
    await page.getByText(/Aceite en casa/).waitFor();
    await button(approved ? 'Aplicar a la lista' : 'Cancelar propuesta').click();
    await page.getByText(approved ? /Cambios aplicados/ : /Propuesta cancelada/).waitFor();
    assert.deepEqual(posts.shift(), { approved });
    await page.getByRole('link', { name: 'Ir a la pantalla principal' }).click();
    await page.waitForURL(origin + '/lists');
  }

  await page.goto(origin + '/profile/integrations/mcp/proposals/' + id);
  await page.getByText('Arroz').waitFor();
  await button('Aprobar cambios').click();
  await page.getByText(/Propuesta aprobada/).waitFor();
  assert.deepEqual(posts.shift(), { approved: true });
  await page.getByText('Ir a mis conexiones').click();
  await button('Vincular').first().click();
  await button('Desvincular').waitFor();
  await button('Retirar acceso').click();
  await page.locator('ion-alert button').last().click();
  await page.getByText(/Aún no has autorizado/).waitFor();
  assert(status.mercacount);
  assert(!status.active);
  assert.deepEqual(errors, []);
});
