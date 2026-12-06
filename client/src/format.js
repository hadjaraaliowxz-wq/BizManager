const numberFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function formatMoney(value, currency = 'FCFA') {
  return `${numberFormatter.format(Number(value) || 0)} ${currency}`;
}

export function formatNumber(value) {
  return numberFormatter.format(Number(value) || 0);
}

export function formatDate(key) {
  if (!key) return '';
  const date = new Date(`${String(key).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(key);
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

export function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function marginOf(product) {
  return (Number(product.salePrice) || 0) - (Number(product.purchasePrice) || 0);
}

export function marginRate(product) {
  const sale = Number(product.salePrice) || 0;
  if (sale <= 0) return 0;
  return Math.round((marginOf(product) / sale) * 1000) / 10;
}
