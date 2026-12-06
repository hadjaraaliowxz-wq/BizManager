import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../server/app.js';
import { Store } from '../server/store.js';

async function withServer(run) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'bizmanager-'));
  const store = new Store(path.join(dir, 'db.json'));
  const app = createApp({ store });
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const call = async (method, url, body) => {
    const response = await fetch(`${baseUrl}${url}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };

  try {
    await run({ call, store, baseUrl });
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

async function createProduct(call, overrides = {}) {
  const response = await call('POST', '/api/products', {
    name: 'Riz 25 kg',
    category: 'Céréales',
    unit: 'sac',
    purchasePrice: 10000,
    salePrice: 13000,
    stock: 10,
    lowStockThreshold: 5,
    ...overrides,
  });
  assert.equal(response.status, 201);
  return response.body.product;
}

test('health endpoint responds', async () => {
  await withServer(async ({ call }) => {
    const response = await call('GET', '/api/health');
    assert.equal(response.status, 200);
    assert.equal(response.body.status, 'ok');
  });
});

test('products can be created, listed, updated and deleted', async () => {
  await withServer(async ({ call }) => {
    const product = await createProduct(call);
    assert.ok(product.id);
    assert.equal(product.stock, 10);
    assert.equal(product.lowStockThreshold, 5);

    const list = await call('GET', '/api/products');
    assert.equal(list.body.products.length, 1);

    const search = await call('GET', '/api/products?search=riz');
    assert.equal(search.body.products.length, 1);
    const missing = await call('GET', '/api/products?search=sucre');
    assert.equal(missing.body.products.length, 0);

    const updated = await call('PUT', `/api/products/${product.id}`, {
      name: 'Riz 25 kg premium',
      salePrice: 14000,
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.product.name, 'Riz 25 kg premium');
    assert.equal(updated.body.product.salePrice, 14000);
    assert.equal(updated.body.product.purchasePrice, 10000);

    const removed = await call('DELETE', `/api/products/${product.id}`);
    assert.equal(removed.status, 200);
    const after = await call('GET', '/api/products');
    assert.equal(after.body.products.length, 0);
  });
});

test('product validation rejects missing or invalid values', async () => {
  await withServer(async ({ call }) => {
    const noName = await call('POST', '/api/products', { salePrice: 1000 });
    assert.equal(noName.status, 400);
    assert.match(noName.body.error, /obligatoire/i);

    const badPrice = await call('POST', '/api/products', { name: 'Sucre', purchasePrice: -5 });
    assert.equal(badPrice.status, 400);

    const badStock = await call('POST', '/api/products', { name: 'Sucre', stock: 1.5 });
    assert.equal(badStock.status, 400);
  });
});

test('stock movements adjust stock and block overselling', async () => {
  await withServer(async ({ call }) => {
    const product = await createProduct(call, { stock: 5 });

    const entry = await call('POST', '/api/movements', {
      productId: product.id,
      type: 'in',
      quantity: 7,
      unitPrice: 9500,
    });
    assert.equal(entry.status, 201);
    assert.equal(entry.body.product.stock, 12);
    assert.equal(entry.body.movement.total, 66500);

    const exit = await call('POST', '/api/movements', {
      productId: product.id,
      type: 'out',
      quantity: 4,
    });
    assert.equal(exit.status, 201);
    assert.equal(exit.body.product.stock, 8);
    // Le prix de vente du produit sert de valeur par défaut.
    assert.equal(exit.body.movement.unitPrice, 13000);
    assert.equal(exit.body.movement.total, 52000);

    const oversell = await call('POST', '/api/movements', {
      productId: product.id,
      type: 'out',
      quantity: 100,
    });
    assert.equal(oversell.status, 400);
    assert.match(oversell.body.error, /Stock insuffisant/);

    const badType = await call('POST', '/api/movements', {
      productId: product.id,
      type: 'transfer',
      quantity: 1,
    });
    assert.equal(badType.status, 400);

    const zeroQuantity = await call('POST', '/api/movements', {
      productId: product.id,
      type: 'in',
      quantity: 0,
    });
    assert.equal(zeroQuantity.status, 400);

    const unknownProduct = await call('POST', '/api/movements', {
      productId: 'nope',
      type: 'in',
      quantity: 1,
    });
    assert.equal(unknownProduct.status, 404);

    const stillEight = await call('GET', '/api/products');
    assert.equal(stillEight.body.products[0].stock, 8);

    const history = await call('GET', '/api/movements');
    assert.equal(history.body.movements.length, 3);
    assert.equal(history.body.movements[0].productName, 'Riz 25 kg');
  });
});

test('editing the stock creates a traced adjustment movement', async () => {
  await withServer(async ({ call }) => {
    const product = await createProduct(call, { stock: 10 });

    await call('PUT', `/api/products/${product.id}`, { stock: 4 });

    const history = await call('GET', '/api/movements');
    assert.equal(history.body.movements.length, 2);
    const adjustment = history.body.movements[0];
    assert.equal(adjustment.type, 'out');
    assert.equal(adjustment.quantity, 6);
    assert.equal(adjustment.note, 'Ajustement manuel');

    const list = await call('GET', '/api/products');
    assert.equal(list.body.products[0].stock, 4);

    const low = await call('GET', '/api/products?lowStock=1');
    assert.equal(low.body.products.length, 1);
  });
});

test('dashboard reports stock value, alerts and goal progress', async () => {
  await withServer(async ({ call }) => {
    const product = await createProduct(call, { stock: 3, lowStockThreshold: 5 });

    await call('PUT', '/api/settings', { shopName: 'Boutique Ali', currency: 'FCFA', monthlyGoal: 100000 });

    const saleResponse = await call('POST', '/api/movements', {
      productId: product.id,
      type: 'out',
      quantity: 2,
    });
    assert.equal(saleResponse.status, 201);

    const response = await call('GET', '/api/dashboard?days=7');
    assert.equal(response.status, 200);
    const dashboard = response.body.dashboard;

    assert.equal(dashboard.currency, 'FCFA');
    assert.equal(dashboard.totals.productCount, 1);
    assert.equal(dashboard.totals.stockUnits, 1);
    assert.equal(dashboard.totals.stockCostValue, 10000);
    assert.equal(dashboard.totals.lowStockCount, 1);
    assert.equal(dashboard.trend.length, 7);
    assert.equal(dashboard.sales.todayRevenue, 26000);
    assert.equal(dashboard.sales.margin30, 6000);
    assert.equal(dashboard.goal.amount, 100000);
    assert.equal(dashboard.goal.monthToDate, 26000);
    assert.equal(dashboard.goal.percent, 26);
    assert.ok(dashboard.goal.projected > 0);
    assert.equal(dashboard.goal.daysInMonth >= 28, true);
  });
});

test('settings are validated and persisted', async () => {
  await withServer(async ({ call }) => {
    const defaults = await call('GET', '/api/settings');
    assert.equal(defaults.body.settings.currency, 'FCFA');

    const updated = await call('PUT', '/api/settings', {
      shopName: 'Épicerie du coin',
      currency: 'FCFA',
      monthlyGoal: 750000,
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.settings.monthlyGoal, 750000);

    const emptyName = await call('PUT', '/api/settings', { shopName: '   ' });
    assert.equal(emptyName.status, 400);

    const reread = await call('GET', '/api/settings');
    assert.equal(reread.body.settings.shopName, 'Épicerie du coin');
  });
});

test('data survives a server restart through the JSON store', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'bizmanager-persist-'));
  const file = path.join(dir, 'db.json');

  const start = async () => {
    const store = new Store(file);
    const app = createApp({ store });
    const server = await new Promise((resolve) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });
    return { server, baseUrl: `http://127.0.0.1:${server.address().port}` };
  };

  const first = await start();
  const created = await fetch(`${first.baseUrl}/api/products`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Savon', purchasePrice: 350, salePrice: 500, stock: 20 }),
  });
  assert.equal(created.status, 201);
  first.server.closeAllConnections?.();
  await new Promise((resolve) => first.server.close(resolve));

  const second = await start();
  const list = await fetch(`${second.baseUrl}/api/products`).then((res) => res.json());
  second.server.closeAllConnections?.();
  await new Promise((resolve) => second.server.close(resolve));

  assert.equal(list.products.length, 1);
  assert.equal(list.products[0].name, 'Savon');
  assert.equal(list.products[0].stock, 20);
});

test('unknown API routes return a JSON 404', async () => {
  await withServer(async ({ call }) => {
    const response = await call('GET', '/api/unknown');
    assert.equal(response.status, 404);
    assert.match(response.body.error, /introuvable/i);
  });
});
