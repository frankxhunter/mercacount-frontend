import assert from 'node:assert/strict';
import test from 'node:test';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'https://app.test';
const dir = resolve(process.env.UI_BUILD || 'dist/mercacount/browser');
const headers = {
  'access-control-allow-origin': origin,
  'access-control-allow-headers': 'Content-Type, Authorization',
  'access-control-allow-methods': 'GET, POST, PATCH',
};
const me = { id: 1, email: 'demo@example.test', displayName: 'Ana', postalCode: '16002' };
const list = { id: 1, name: 'Casa', defaultStore: 'mercadona', createdBy: 1, memberCount: 7 };
const items = [
  'Leche entera',
  'Pan integral',
  'Tomates',
  'Aceite de oliva virgen extra de primera extracción en frío',
  'Arroz',
  'Café molido',
  'Yogur natural',
  'Chocolate',
  'Galletas',
  'Agua mineral',
].map((name, id) => ({
  id: id + 1,
  state: 'active',
  quantity: id ? 1 : 6,
  participantIds: id === 0 ? [1, 2] : [1],
  addedBy: 1,
  product: {
    id: id + 1,
    name,
    store: id === 9 ? 'dia' : 'mercadona',
    unitPriceCents: [100, 180, 300, 825, 110, 550, 230, 120, 125456, null][id],
  },
}));

test('primera lista, detalle, comparación y cierre en ambos temas', async (t) => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  t.after(() => browser.close());
  for (const theme of ['dark', 'light']) {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    page.setDefaultTimeout(7500);
    await page.addInitScript((theme) => localStorage.setItem('mc.theme', theme), theme);
    let empty = true,
      order;
    const members = ['Ana', 'Max', 'Mar', 'Isa', 'Pau', 'Rosa', 'Leo'].map((displayName, i) => ({
      userId: i + 1,
      displayName,
      email: me.email,
      joinedAt: '2026-01-0' + (i + 1),
    }));
    await page.route('**/*', (route) => {
      const req = route.request();
      const { hostname, pathname } = new URL(req.url());
      if (hostname === 'app.test')
        return route.fulfill({ path: join(dir, pathname.includes('.') ? pathname : 'index.html') });
      if (hostname !== 'api.mercacount.app') return route.abort();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const send = (json) => route.fulfill({ headers, json });
      if (pathname === '/api/auth/login')
        return send({ token: 'test', refreshToken: 'test-refresh', email: me.email });
      if (pathname === '/api/me') return send(me);
      if (pathname === '/api/lists') return send(empty ? [] : [list]);
      if (pathname.endsWith('/members')) return send(members);
      if (pathname.endsWith('/orders') && req.method() === 'POST') {
        order = req.postDataJSON();
        return send({ id: 1 });
      }
      if (pathname.endsWith('/comparison/preview')) {
        const lines = items.slice(0, 3).map(({ id, product, quantity }, i) => {
          const original = { product, quantity, totalCents: product.unitPriceCents * quantity };
          const selected =
            i === 2
              ? null
              : { ...original, product: { ...product, id: id + 10, store: 'lidl' }, totalCents: [564, 156][i] };
          return {
            itemId: id,
            original,
            match: { selected, status: selected ? 'equivalent' : 'missing', alternatives: [] },
          };
        });
        return send({
          name: list.name,
          compared: 2,
          originalCents: 780,
          optimizedCents: 720,
          mercadonaCents: 780,
          lidlCents: 720,
          lines,
        });
      }
      if (pathname.endsWith('/lists/1')) return send(list);
      if (pathname.endsWith('/items')) return send(items);
      return send([]);
    });
    const capture = async (screen, selector) => {
      for (const width of [390, 320, 768, 1280]) {
        await page.setViewportSize({ width, height: 812 });
        await page.locator(selector).first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(300);
        if (process.env.UI_SHOTS) {
          await page.screenshot({ path: join(process.env.UI_SHOTS, theme + '-' + screen + '-' + width + '.png') });
          if (screen === 'detail')
            console.log(
              theme,
              width,
              await page
                .locator('ion-item-sliding')
                .evaluateAll(
                  (rows) =>
                    rows.filter(
                      (row) =>
                        row.getBoundingClientRect().bottom <=
                        document.querySelector('.actions').getBoundingClientRect().top,
                    ).length,
                ),
            );
        }
        assert(
          await page
            .locator(selector)
            .first()
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          screen + ' ' + width,
        );
      }
    };
    await page.goto(origin + '/login');
    await page.locator('#login-email').fill(me.email);
    await page.locator('#login-password').fill('Test1234!');
    await page.locator('#login-password').press('Enter');
    await page.waitForURL(origin + '/lists');
    await capture('empty', 'mc-lists-panel .wrap:visible');
    await page.getByRole('button', { name: 'Crear lista', exact: true }).click();
    await page.waitForURL(origin + '/lists/new');
    empty = false;
    await page.goto(origin + '/lists/1');
    await page.getByText('Leche entera').first().waitFor();
    await page.getByText('1280,71 €', { exact: true }).waitFor();
    await capture('detail', '.mc-page:has(ion-item-sliding)');
    await page.setViewportSize({ width: 320, height: 640 });
    const rows = page.locator('ion-item-sliding mc-card-row');
    await rows.last().scrollIntoViewIfNeeded();
    assert(
      await rows
        .last()
        .evaluate(
          (row) =>
            row.getBoundingClientRect().bottom <=
            document.querySelector('.actions').getBoundingClientRect().top + 1,
        ),
    );
    const search = page.getByRole('button', { name: 'Buscar en la lista' });
    await search.click();
    await page.getByLabel('Filtrar artículos').fill('zzzz');
    await page.getByText('No hay artículos que coincidan con tu búsqueda.').waitFor();
    await search.click();
    await rows.first().press(theme === 'dark' ? 'Space' : 'Enter');
    await page.getByRole('button', { name: 'Quitar de la lista' }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('ion-modal:visible').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Añadir producto' }).click();
    await page.waitForURL(/add/);
    await page.goto(origin + '/lists/1');
    await page.getByRole('button', { name: 'Comparar precios' }).click();
    await page.locator('.saving.good').filter({ hasText: '0,60 €' }).waitFor();
    await capture('comparison', 'mc-comparison .mc-page');
    await page.getByRole('button', { name: /Pendientes/ }).click();
    await page.getByRole('article').getByText('3,00 €', { exact: true }).waitFor();
    await page.goto(origin + '/lists/1');
    await page.getByRole('button', { name: 'Cerrar compra', exact: true }).click();
    await page.locator('.reason').waitFor();
    await capture('checkout', '.mc-page:has(mc-check-row)');
    await page.setViewportSize({ width: 320, height: 640 });
    const confirm = page.getByRole('button', { name: 'Confirmar pedido' });
    const review = page.getByRole('button', { name: 'Revisar reparto' });
    assert(await review.isDisabled());
    await page.getByLabel('Precio en euros de Agua mineral').fill('1,29');
    await page.locator('#ship').fill('2');
    await page.getByText('1287,00 €', { exact: true }).waitFor();
    await review.click();
    await capture('review', '.mc-page:has(.expense)');
    await page.setViewportSize({ width: 320, height: 640 });
    const shipping = page.locator('.expense').first();
    await shipping.locator('summary').click();
    await shipping.getByRole('checkbox', {name:'Ana'}).uncheck();
    const max = shipping.getByLabel('Max · Gastos de envío en euros');
    await max.fill('2,01');
    assert(await confirm.isDisabled());
    await max.fill('1,00');
    const milk = page.locator('.expense').nth(1);
    await milk.locator('summary').click();
    await milk.getByLabel(/Max · 6 × Leche/).fill('4,25');
    await page.locator('.person').nth(1).getByText('5,25 €').waitFor();
    await page.getByRole('button', {name: /Editar compra/}).click();
    assert.equal(order, undefined);
    await review.click();
    await page.locator('.person').nth(1).getByText('5,25 €').waitFor();
    await confirm.click();
    await page.waitForURL(/tab=pedidos/);
    assert.equal(order.shippingCents, 200);
    assert.equal(order.paidBy, 1);
    assert.deepEqual(order.lines[0].shares, {1:175, 2:425});
    assert.deepEqual(order.shippingShares, {2:100, 3:20, 4:20, 5:20, 6:20, 7:20});
    assert.equal(order.lines.at(-1).unitPriceCents, 129);
    await page.goto(origin + '/profile');
    await page.locator('summary').filter({ hasText: 'Apariencia' }).click();
    const opposite = theme === 'dark' ? 'Claro' : 'Oscuro';
    await page.locator('ion-segment-button').filter({ hasText: opposite }).click();
    await page.waitForFunction(
      (bg) => document.querySelector('meta[name=theme-color]').content === bg,
      theme === 'dark' ? '#FFF8E9' : '#101935',
    );
    await page.close();
  }
});
