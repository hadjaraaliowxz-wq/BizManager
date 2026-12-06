const DAY_MS = 24 * 60 * 60 * 1000;

export function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

export function dateKey(value) {
  return String(value || '').slice(0, 10);
}

function shiftDays(key, amount) {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function monthKeyOf(key) {
  return key.slice(0, 7);
}

/**
 * Builds every figure the dashboard needs, including forward-looking
 * projections (month-end revenue at the current pace) so the merchant can
 * see whether the goal will be reached.
 */
export function buildDashboard({ products = [], movements = [], settings = {} }, { days = 14, now = new Date() } = {}) {
  const currency = settings.currency || 'FCFA';
  const todayKey = now.toISOString().slice(0, 10);
  const rangeDays = Math.min(Math.max(Number(days) || 14, 1), 90);

  const productById = new Map(products.map((product) => [product.id, product]));

  let stockUnits = 0;
  let stockCostValue = 0;
  let stockSaleValue = 0;
  for (const product of products) {
    stockUnits += product.stock;
    stockCostValue += product.stock * product.purchasePrice;
    stockSaleValue += product.stock * product.salePrice;
  }

  const lowStock = products
    .filter((product) => product.stock <= product.lowStockThreshold)
    .map((product) => ({
      id: product.id,
      name: product.name,
      unit: product.unit,
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold,
      missing: Math.max(product.lowStockThreshold - product.stock, 0),
      outOfStock: product.stock <= 0,
    }))
    .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name, 'fr'));

  const sales = movements.filter((movement) => movement.type === 'out');
  const revenueOf = (movement) => round2(movement.total ?? movement.quantity * movement.unitPrice);
  const costOf = (movement) =>
    round2(movement.quantity * (movement.unitCost ?? productById.get(movement.productId)?.purchasePrice ?? 0));

  const trendMap = new Map();
  for (const movement of sales) {
    const key = dateKey(movement.date);
    const entry = trendMap.get(key) || { revenue: 0, cost: 0, units: 0 };
    entry.revenue += revenueOf(movement);
    entry.cost += costOf(movement);
    entry.units += movement.quantity;
    trendMap.set(key, entry);
  }

  const trend = [];
  for (let offset = rangeDays - 1; offset >= 0; offset -= 1) {
    const key = shiftDays(todayKey, -offset);
    const entry = trendMap.get(key) || { revenue: 0, cost: 0, units: 0 };
    trend.push({
      date: key,
      revenue: round2(entry.revenue),
      cost: round2(entry.cost),
      margin: round2(entry.revenue - entry.cost),
      units: entry.units,
    });
  }

  const from7 = shiftDays(todayKey, -6);
  const from30 = shiftDays(todayKey, -29);
  const windowTotals = (from) => {
    let revenue = 0;
    let cost = 0;
    let units = 0;
    let count = 0;
    for (const movement of sales) {
      const key = dateKey(movement.date);
      if (key < from || key > todayKey) continue;
      revenue += revenueOf(movement);
      cost += costOf(movement);
      units += movement.quantity;
      count += 1;
    }
    return { revenue: round2(revenue), cost: round2(cost), margin: round2(revenue - cost), units, count };
  };

  const last7 = windowTotals(from7);
  const last30 = windowTotals(from30);
  const todayTotals = trendMap.get(todayKey) || { revenue: 0, cost: 0, units: 0 };

  const topMap = new Map();
  for (const movement of sales) {
    const key = dateKey(movement.date);
    if (key < from30 || key > todayKey) continue;
    const entry = topMap.get(movement.productId) || { productId: movement.productId, units: 0, revenue: 0 };
    entry.units += movement.quantity;
    entry.revenue += revenueOf(movement);
    topMap.set(movement.productId, entry);
  }
  const topProducts = [...topMap.values()]
    .map((entry) => ({
      ...entry,
      revenue: round2(entry.revenue),
      name: productById.get(entry.productId)?.name || 'Produit supprimé',
      unit: productById.get(entry.productId)?.unit || '',
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const monthMap = new Map();
  for (const movement of sales) {
    const key = monthKeyOf(dateKey(movement.date));
    const entry = monthMap.get(key) || { revenue: 0, cost: 0 };
    entry.revenue += revenueOf(movement);
    entry.cost += costOf(movement);
    monthMap.set(key, entry);
  }

  const monthly = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    const key = date.toISOString().slice(0, 7);
    const entry = monthMap.get(key) || { revenue: 0, cost: 0 };
    monthly.push({
      month: key,
      revenue: round2(entry.revenue),
      margin: round2(entry.revenue - entry.cost),
    });
  }

  const monthPrefix = todayKey.slice(0, 7);
  let monthToDate = 0;
  let monthCost = 0;
  for (const movement of sales) {
    if (!dateKey(movement.date).startsWith(monthPrefix)) continue;
    monthToDate += revenueOf(movement);
    monthCost += costOf(movement);
  }
  monthToDate = round2(monthToDate);

  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const daysElapsed = now.getUTCDate();
  const daysRemaining = Math.max(daysInMonth - daysElapsed, 0);
  const amount = Number(settings.monthlyGoal) || 0;
  const dailyPace = daysElapsed > 0 ? monthToDate / daysElapsed : 0;
  const projected = round2(dailyPace * daysInMonth);
  const remaining = Math.max(round2(amount - monthToDate), 0);
  const requiredDailyPace = daysRemaining > 0 ? round2(remaining / daysRemaining) : remaining;

  const goal = {
    amount,
    monthToDate,
    monthMargin: round2(monthToDate - monthCost),
    percent: amount > 0 ? round2((monthToDate / amount) * 100) : 0,
    projected,
    projectedPercent: amount > 0 ? round2((projected / amount) * 100) : 0,
    gap: round2(projected - amount),
    remaining,
    requiredDailyPace,
    dailyPace: round2(dailyPace),
    daysElapsed,
    daysRemaining,
    daysInMonth,
    onTrack: amount > 0 ? projected >= amount : false,
    reached: amount > 0 && monthToDate >= amount,
  };

  return {
    generatedAt: now.toISOString(),
    currency,
    rangeDays,
    totals: {
      productCount: products.length,
      stockUnits,
      stockCostValue: round2(stockCostValue),
      stockSaleValue: round2(stockSaleValue),
      potentialMargin: round2(stockSaleValue - stockCostValue),
      lowStockCount: lowStock.length,
    },
    lowStock,
    sales: {
      todayRevenue: round2(todayTotals.revenue),
      todayUnits: todayTotals.units,
      revenue7: last7.revenue,
      revenue30: last30.revenue,
      margin30: last30.margin,
      units30: last30.units,
      salesCount30: last30.count,
    },
    trend,
    topProducts,
    monthly,
    goal,
  };
}

export { DAY_MS };
