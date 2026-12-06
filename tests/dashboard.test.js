import assert from 'node:assert/strict';
import test from 'node:test';
import { buildDashboard } from '../server/dashboard.js';

const NOW = new Date('2026-03-10T09:00:00Z');

function product(overrides = {}) {
  return {
    id: overrides.id || 'p1',
    name: overrides.name || 'Riz 25 kg',
    category: 'Céréales',
    unit: 'sac',
    purchasePrice: overrides.purchasePrice ?? 10000,
    salePrice: overrides.salePrice ?? 13000,
    stock: overrides.stock ?? 4,
    lowStockThreshold: overrides.lowStockThreshold ?? 5,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function sale({ productId = 'p1', quantity = 2, unitPrice = 13000, unitCost = 10000, date }) {
  return {
    id: `m-${Math.random()}`,
    productId,
    type: 'out',
    quantity,
    unitPrice,
    unitCost,
    total: quantity * unitPrice,
    note: '',
    date,
    createdAt: `${date}T10:00:00.000Z`,
  };
}

test('buildDashboard computes stock valuation and low stock alerts', () => {
  const data = {
    products: [
      product({ id: 'p1', stock: 4, lowStockThreshold: 5 }),
      product({ id: 'p2', name: 'Huile 5 L', stock: 12, purchasePrice: 4000, salePrice: 5000, lowStockThreshold: 3 }),
    ],
    movements: [],
    settings: { currency: 'FCFA', monthlyGoal: 100000 },
  };

  const dashboard = buildDashboard(data, { days: 7, now: NOW });

  assert.equal(dashboard.totals.productCount, 2);
  assert.equal(dashboard.totals.stockUnits, 16);
  assert.equal(dashboard.totals.stockCostValue, 4 * 10000 + 12 * 4000);
  assert.equal(dashboard.totals.stockSaleValue, 4 * 13000 + 12 * 5000);
  assert.equal(dashboard.totals.potentialMargin, 12000 + 12000);
  assert.equal(dashboard.totals.lowStockCount, 1);
  assert.equal(dashboard.lowStock[0].id, 'p1');
  assert.equal(dashboard.lowStock[0].missing, 1);
  assert.equal(dashboard.lowStock[0].outOfStock, false);
});

test('buildDashboard builds a continuous daily trend ending today', () => {
  const data = {
    products: [product()],
    movements: [
      sale({ date: '2026-03-10', quantity: 2 }),
      sale({ date: '2026-03-09', quantity: 1 }),
      sale({ date: '2026-02-01', quantity: 5 }),
    ],
    settings: { currency: 'FCFA', monthlyGoal: 100000 },
  };

  const dashboard = buildDashboard(data, { days: 5, now: NOW });

  assert.equal(dashboard.trend.length, 5);
  assert.equal(dashboard.trend.at(-1).date, '2026-03-10');
  assert.equal(dashboard.trend.at(-1).revenue, 26000);
  assert.equal(dashboard.trend.at(-1).margin, 6000);
  assert.equal(dashboard.trend.at(-2).revenue, 13000);
  assert.equal(dashboard.trend[0].date, '2026-03-06');
  assert.equal(dashboard.sales.todayRevenue, 26000);
  assert.equal(dashboard.sales.revenue30, 39000);
  assert.equal(dashboard.sales.salesCount30, 2);
});

test('buildDashboard projects month-end revenue from the current pace', () => {
  const data = {
    products: [product()],
    movements: [sale({ date: '2026-03-02', quantity: 2 }), sale({ date: '2026-03-09', quantity: 2 })],
    settings: { currency: 'FCFA', monthlyGoal: 400000 },
  };

  const dashboard = buildDashboard(data, { days: 7, now: NOW });
  const { goal } = dashboard;

  // 26 000 réalisés en 10 jours -> 2 600/jour -> 80 600 projetés sur 31 jours
  assert.equal(goal.monthToDate, 52000);
  assert.equal(goal.daysElapsed, 10);
  assert.equal(goal.daysInMonth, 31);
  assert.equal(goal.daysRemaining, 21);
  assert.equal(goal.projected, Math.round(52000 / 10 * 31 * 100) / 100);
  assert.equal(goal.percent, 13);
  assert.equal(goal.onTrack, false);
  assert.equal(goal.reached, false);
  assert.equal(goal.remaining, 348000);
  assert.equal(goal.requiredDailyPace, Math.round((348000 / 21) * 100) / 100);
  assert.ok(goal.projectedPercent > 0);
});

test('buildDashboard flags an on-track goal and keeps zero-goal safe', () => {
  const strong = buildDashboard(
    {
      products: [product()],
      movements: [sale({ date: '2026-03-05', quantity: 10, unitPrice: 13000 })],
      settings: { currency: 'FCFA', monthlyGoal: 100000 },
    },
    { days: 7, now: NOW },
  );
  assert.equal(strong.goal.onTrack, true);
  assert.equal(strong.goal.reached, true);
  assert.equal(strong.goal.remaining, 0);

  const noGoal = buildDashboard(
    { products: [], movements: [], settings: { currency: 'FCFA', monthlyGoal: 0 } },
    { days: 7, now: NOW },
  );
  assert.equal(noGoal.goal.percent, 0);
  assert.equal(noGoal.goal.onTrack, false);
  assert.equal(noGoal.goal.projected, 0);
});

test('buildDashboard aggregates top products and six monthly buckets', () => {
  const data = {
    products: [
      product({ id: 'p1', name: 'Riz' }),
      product({ id: 'p2', name: 'Huile' }),
    ],
    movements: [
      sale({ productId: 'p2', date: '2026-03-08', quantity: 6, unitPrice: 5000, unitCost: 4000 }),
      sale({ productId: 'p1', date: '2026-03-08', quantity: 1, unitPrice: 13000, unitCost: 10000 }),
      sale({ productId: 'p2', date: '2026-01-15', quantity: 3, unitPrice: 5000, unitCost: 4000 }),
    ],
    settings: { currency: 'FCFA', monthlyGoal: 100000 },
  };

  const dashboard = buildDashboard(data, { days: 7, now: NOW });

  assert.equal(dashboard.topProducts.length, 2);
  assert.equal(dashboard.topProducts[0].name, 'Huile');
  assert.equal(dashboard.topProducts[0].revenue, 30000);
  assert.equal(dashboard.monthly.length, 6);
  assert.equal(dashboard.monthly.at(-1).month, '2026-03');
  assert.equal(dashboard.monthly.at(-1).revenue, 43000);
  assert.equal(dashboard.monthly.at(-3).month, '2026-01');
  assert.equal(dashboard.monthly.at(-3).revenue, 15000);
});
