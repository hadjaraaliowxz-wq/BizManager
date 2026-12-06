import GoalProgress from '../components/GoalProgress.jsx';
import TrendChart from '../components/TrendChart.jsx';
import { formatMoney, formatNumber } from '../format.js';

function Stat({ label, value, hint, tone }) {
  return (
    <div className={tone ? `stat stat-${tone}` : 'stat'}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint muted">{hint}</span>}
    </div>
  );
}

export default function Dashboard({ dashboard, currency, loading, onOpenProducts }) {
  if (loading && !dashboard) return <p className="empty">Chargement du tableau de bord…</p>;
  if (!dashboard) return <p className="empty">Aucune donnée disponible pour le moment.</p>;

  const { totals, sales, lowStock, topProducts, goal, monthly, trend } = dashboard;
  const maxMonth = Math.max(...monthly.map((month) => month.revenue), 1);

  return (
    <div className="stack">
      <section className="stats-grid">
        <Stat
          label="Valeur du stock (coût)"
          value={formatMoney(totals.stockCostValue, currency)}
          hint={`${formatNumber(totals.stockUnits)} unités · ${formatNumber(totals.productCount)} produits`}
        />
        <Stat
          label="Valeur de vente potentielle"
          value={formatMoney(totals.stockSaleValue, currency)}
          hint={`Marge potentielle : ${formatMoney(totals.potentialMargin, currency)}`}
        />
        <Stat
          label="Ventes (30 jours)"
          value={formatMoney(sales.revenue30, currency)}
          hint={`Marge : ${formatMoney(sales.margin30, currency)} · ${formatNumber(sales.salesCount30)} ventes`}
        />
        <Stat
          label="Alertes de stock"
          value={formatNumber(totals.lowStockCount)}
          hint={totals.lowStockCount ? 'Produits à réapprovisionner' : 'Tous les stocks sont sains'}
          tone={totals.lowStockCount ? 'warn' : 'ok'}
        />
      </section>

      <GoalProgress goal={goal} currency={currency} />

      <TrendChart trend={trend} currency={currency} />

      <div className="two-cols">
        <section className="card">
          <header className="card-head">
            <h2>Stocks faibles</h2>
            <button type="button" className="link" onClick={onOpenProducts}>
              Gérer les produits
            </button>
          </header>
          {lowStock.length === 0 ? (
            <p className="empty">Aucun produit sous le seuil d’alerte.</p>
          ) : (
            <ul className="alert-list">
              {lowStock.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.name}</strong>
                    <span className="muted"> · seuil {item.lowStockThreshold} {item.unit}</span>
                  </div>
                  <span className={item.outOfStock ? 'badge badge-danger' : 'badge badge-warn'}>
                    {item.outOfStock ? 'Rupture' : `${item.stock} restant(s)`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <header className="card-head">
            <h2>Meilleures ventes (30 j)</h2>
          </header>
          {topProducts.length === 0 ? (
            <p className="empty">Aucune vente enregistrée sur la période.</p>
          ) : (
            <ul className="rank-list">
              {topProducts.map((item, index) => (
                <li key={item.productId}>
                  <span className="rank">{index + 1}</span>
                  <div className="rank-main">
                    <strong>{item.name}</strong>
                    <span className="muted">
                      {formatNumber(item.units)} {item.unit}
                    </span>
                  </div>
                  <strong>{formatMoney(item.revenue, currency)}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <header className="card-head">
          <h2>Progression des 6 derniers mois</h2>
          <span className="muted">Chiffre d’affaires</span>
        </header>
        <ul className="month-list">
          {monthly.map((month) => (
            <li key={month.month}>
              <span className="month-label">
                {new Date(`${month.month}-01T00:00:00`).toLocaleDateString('fr-FR', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <span className="month-bar">
                <span style={{ width: `${Math.max((month.revenue / maxMonth) * 100, 1)}%` }} />
              </span>
              <span className="month-value">{formatMoney(month.revenue, currency)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
