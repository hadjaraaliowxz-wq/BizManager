import { formatDate, formatMoney, formatNumber } from '../format.js';

export default function TrendChart({ trend, currency }) {
  if (!trend || trend.length === 0) return null;

  const max = Math.max(...trend.map((day) => day.revenue), 1);
  const total = trend.reduce((sum, day) => sum + day.revenue, 0);
  const units = trend.reduce((sum, day) => sum + day.units, 0);

  return (
    <section className="card">
      <header className="card-head">
        <h2>Ventes des {trend.length} derniers jours</h2>
        <span className="muted">
          {formatMoney(total, currency)} · {formatNumber(units)} unités
        </span>
      </header>
      <div className="chart" aria-hidden="true">
        {trend.map((day) => (
          <div
            className="chart-col"
            key={day.date}
            title={`${formatDate(day.date)} — ${formatMoney(day.revenue, currency)} (${day.units} unités)`}
          >
            <div
              className={day.revenue > 0 ? 'chart-bar' : 'chart-bar chart-bar-empty'}
              style={{ height: `${Math.max((day.revenue / max) * 100, day.revenue > 0 ? 6 : 2)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="chart-labels">
        <span>{formatDate(trend[0].date)}</span>
        <span>{formatDate(trend[trend.length - 1].date)}</span>
      </div>
    </section>
  );
}
