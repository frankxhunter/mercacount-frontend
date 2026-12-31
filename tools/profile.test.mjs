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
for (const width of [320, 1280]) test('Perfil, preferencias y arranque a ' + width, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height: 812 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const me = { id: 8, displayName: 'Ana García', email: 'demo@example.test', postalCode: null };
  const lists = ['Viaje', 'Casa'].map((name, id) => ({ id: id + 1, name, defaultStore: 'mercadona', createdBy: 8, memberCount: 1 }));
  await page.addInitScript(width => {
    localStorage.setItem('mc.theme', width === 320 ? 'dark' : 'light');
    for (const key of ['email', 'token', 'refreshToken']) localStorage.setItem('mc.' + key, 'test');
    Object.defineProperty(navigator, 'share', { value: async data => { window.shared = data.url; } });
    const worker = new EventTarget();
    worker.controller = { postMessage: ({ action, nonce }) => {
      if (action !== 'CHECK_FOR_UPDATES') return;
      worker.dispatchEvent(new MessageEvent('message', { data: { type: 'OPERATION_COMPLETED', nonce, result: !!window.available } }));
    } };
    worker.register = async () => ({});
    Object.defineProperty(navigator, 'serviceWorker', { value: worker });
  }, width);
  await page.route('**/*', route => {
    const req = route.request();
    const { hostname, pathname } = new URL(req.url());
    if (hostname === 'app.test') return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
    if (hostname !== 'api.mercacount.app') return route.abort();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const json = pathname === '/api/me' ? me : pathname === '/api/lists' ? lists :
      lists.find(l => pathname === '/api/lists/' + l.id) ?? [];
    return route.fulfill({ headers, json });
  });
  const open = text => page.locator('summary').filter({ hasText: text }).first().click();
  await page.goto(origin + '/profile');
  await page.locator('.avatar').getByText('AG').waitFor();
  if (process.env.UI_SHOTS) await page.screenshot({ path: join(process.env.UI_SHOTS, 'profile-' + width + '.png') });
  await open('Editar perfil');
  await page.getByRole('button', { name: 'Menta' }).click();
  await open('Lista predeterminada');
  await page.selectOption('#start-list', '2');
  await page.reload();
  await open('Editar perfil');
  assert.equal(await page.getByRole('button', { name: 'Menta' }).getAttribute('aria-pressed'), 'true');
  await open('Centro de ayuda');
  await open('¿Cómo comparto');
  await page.getByText(/Abre la lista/).waitFor();
  await open('Reportar un problema');
  assert.match(await page.getByText('Abrir correo').getAttribute('href'), /^mailto:.*subject=/);
  await page.getByText('Compartir MercaCount').click();
  assert.equal(await page.evaluate(() => window.shared), 'https://www.mercacount.app/about');
  await open('Novedades');
  await page.getByText('Perfil personalizado').waitFor();
  assert.ok(await page.locator('.mc-page').last().evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.getByText('Buscar actualizaciones').click();
  await page.getByText('Tienes la última versión.').waitFor();
  await page.evaluate(() => window.available = true);
  await page.getByText('Buscar actualizaciones').click();
  await page.locator('ion-toast.mc-update').waitFor();
  await page.goto(origin + '/lists');
  await page.waitForURL(origin + '/lists/2');
  if (width === 320) {
    await page.locator('ion-back-button').click();
    await page.waitForURL(origin + '/lists');
  }
  await page.goto(origin + '/lists/1');
  await page.locator('main h1.mc-list-title').getByText('Viaje').waitFor();
  me.id = 9;
  await page.goto(origin + '/lists');
  await page.locator('mc-lists-panel').first().waitFor();
  assert.equal(page.url(), origin + '/lists');
  await page.goto(origin + '/profile');
  await open('Editar perfil');
  assert.equal(await page.getByRole('button', { name: 'Coral' }).getAttribute('aria-pressed'), 'true');
  for (const route of ['/privacy', '/terms']) {
    await page.locator('mc-profile-page a[href="' + route + '"]').click();
    await page.waitForURL(origin + route);
    await page.locator('.public-page:visible header').getByText('Perfil').click();
    await page.waitForURL(origin + '/profile');
  }
  me.id = 8;
  lists.pop();
  await page.goto(origin + '/');
  await page.locator('mc-lists-panel').first().waitFor();
  assert.equal(page.url(), origin + '/lists');
  assert.deepEqual(errors, []);
});
