import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const current = resolve('dist/mercacount/browser');
const types = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.json':'application/json' };

test('ayuda breve y sesión sin red con el service worker de Angular', async t => {
  let build = process.env.PREVIOUS_BUILD || current;
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const file = resolve(build, '.' + (extname(pathname) ? pathname : '/index.html'));
    if (!file.startsWith(build + '/')) return res.writeHead(404).end();
    try {
      const data = await readFile(file);
      res.setHeader('content-type', types[extname(file)] || 'application/octet-stream');
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  const page = await browser.newPage({viewport:{width:390,height:812}});
  page.setDefaultTimeout(12000);
  await page.context().route('https://**',route => route.abort());
  await page.goto(origin + '/privacy');
  await page.locator('.public-page h1').waitFor();
  await page.evaluate(async () => {
    for (const key of ['email', 'token', 'refreshToken']) localStorage.setItem('mc.'+key, 'test');
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // La primera navegación controlada completa la precarga del shell.
  await page.reload();
  await page.locator('.public-page h1').waitFor();
  if (build !== current) {
    build = current;
    await page.evaluate(() => navigator.serviceWorker.controller.postMessage({action:'CHECK_FOR_UPDATES',nonce:991}));
    await page.locator('ion-toast.mc-update').waitFor();
    await page.reload();
    await page.getByText('Ver versión actualizada').waitFor();
  }
  await page.context().setOffline(true);
  await page.goto(origin + '/profile');
  await page.getByText('Centro de ayuda', {exact:true}).click();
  await page.getByText('¿Cómo comparto una lista?').click();
  await page.getByText(/Abre la lista, entra/).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('mc.email')), 'test');
  for (const path of ['/privacy','/terms','/about','/help/mcp']) {
    await page.goto(origin + path);
    await page.locator('h1').first().waitFor();
    assert.equal(page.url(), origin + path);
  }
});
