import { formatMoney } from '../format.js';

export default function GoalProgress({ goal, currency }) {
  const percent = Math.max(0, Math.min(goal.percent, 100));
  const projectedPercent = Math.max(0, Math.min(goal.projectedPercent, 100));

  let status = 'none';
  let label = 'Aucun objectif défini';
  if (goal.amount > 0) {
    if (goal.reached) {
      status = 'reached';
      label = 'Objectif atteint 🎉';
    } else if (goal.onTrack) {
      status = 'ontrack';
      label = 'En avance sur le rythme';
    } else {
      status = 'behind';
      label = 'En retard sur le rythme';
    }
  }

  return (
    <section className="card goal">
      <header className="card-head">
        <div>
          <h2>Progression vers l’objectif du mois</h2>
          <p className="muted">
            Projection de fin de mois : <strong>{formatMoney(goal.projected, currency)}</strong>
            {goal.amount > 0 && goal.gap !== 0 && (
              <span> ({goal.gap > 0 ? '+' : ''}{formatMoney(goal.gap, currency)} vs objectif)</span>
            )}
          </p>
        </div>
        <span className={`badge badge-${status}`}>{label}</span>
      </header>

      <div
        className="progress"
        role="progressbar"
        aria-valuenow={Math.round(goal.percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progression de l’objectif du mois"
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
        {goal.amount > 0 && (
          <div
            className="progress-marker"
            style={{ left: `${projectedPercent}%` }}
            title={`Projection : ${formatMoney(goal.projected, currency)}`}
          />
        )}
      </div>

      <div className="goal-grid">
        <div>
          <span className="muted">Réalisé ce mois</span>
          <strong>{formatMoney(goal.monthToDate, currency)}</strong>
        </div>
        <div>
          <span className="muted">Objectif</span>
          <strong>{formatMoney(goal.amount, currency)}</strong>
        </div>
        <div>
          <span className="muted">Progression</span>
          <strong>{Math.round(goal.percent)} %</strong>
        </div>
        <div>
          <span className="muted">Reste à faire</span>
          <strong>{formatMoney(goal.remaining, currency)}</strong>
        </div>
        <div>
          <span className="muted">Sur {goal.daysRemaining} jour(s)</span>
          <strong>{formatMoney(goal.requiredDailyPace, currency)} / jour</strong>
        </div>
      </div>
    </section>
  );
}
