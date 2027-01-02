import assert from 'node:assert/strict';
import test from 'node:test';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { renderSVG } from 'uqr';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'https://www.mercacount.app';
const dir = resolve('dist/mercacount/browser');
const headers = {
  'access-control-allow-origin': origin,
  'access-control-allow-headers': 'Content-Type, Authorization',
  'access-control-allow-methods': 'GET, POST',
};

for (const create of [false, true]) test(create ? 'Crear mi lista vuelve al formulario tras el registro' : 'confirmación, invitación, Google y QR permanecen en www', async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers:'block' });
  page.setDefaultTimeout(6000);
  const list = {id:1, name:'Casa', defaultStore:'mercadona', createdBy:1, memberCount:2};
  const link = origin + '/join/DEMO';
  let confirmed, accepted, google;
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    if (url.origin === origin) return route.fulfill({ path:join(dir,path.includes('.') ? path : 'index.html') });
    if (url.hostname === 'accounts.google.com') return route.fulfill({
      contentType:'application/javascript', body:`
        window.google = { accounts: { id: {
          initialize({callback}) { this.callback = callback; },
          renderButton(el, {state}) {
            const button = document.createElement('button');
            button.textContent = 'Google de prueba';
            button.onclick = () => this.callback({state,credential:'test'});
            el.append(button);
          }
        } } };` });
    if (url.hostname !== 'api.mercacount.app') return route.abort();
    if (request.method() === 'OPTIONS') return route.fulfill({status:204, headers});
    if (path === '/api/auth/confirm-email') {
      confirmed = url.searchParams.get('token');
      return route.fulfill({body:'OK', headers});
    }
    if (path === '/api/auth/google') {
      google = request.postDataJSON();
      return route.fulfill({json:{token:'test', refreshToken:'test', email:'demo@example.test'}, headers});
    }
    if (path === '/api/invitations/DEMO/accept') accepted = request.method();
    const json = path.endsWith('/invitations') ? [{code:'DEMO',link,expiresAt:new Date(Date.now()+86400000)}]
      : path.endsWith('/accept') || path === '/api/lists/1' ? list
      : path === '/api/me' ? {id:1,email:'demo@example.test'} : [];
    return route.fulfill({json,headers});
  });
  await page.goto(origin+'/lists/new');
  await page.waitForURL(origin+'/register');
  if (create) {
    await page.reload();
    await page.locator('mc-google-button button').click();
    await page.getByText('Google de prueba').click();
    await page.waitForURL(origin+'/lists/new');
    assert.equal(await page.evaluate(() => sessionStorage.getItem('mcpReturn')), null);
    return;
  }
  await page.goto(origin+'/confirm-email?token=demo%2Btest');
  await page.locator('.badge.ok').waitFor();
  assert.equal(confirmed,'demo+test');
  await page.goto(link);
  await page.locator('mc-join-page a[href="/login"]').click();
  await page.locator('mc-google-button button').click();
  await page.getByText('Google de prueba').click();
  await page.waitForURL(origin+'/lists/1');
  assert.deepEqual(google,{token:'test'});
  assert.equal(accepted,'POST');
  await page.goto(origin+'/lists/1/invite');
  const src = await page.locator('mc-invitation-qr img').getAttribute('src');
  assert.equal(decodeURIComponent(src.split(',')[1]),renderSVG(link,{border:4,ecc:'M'}));
});
