import { useState } from 'react';
import { formatMoney } from '../format.js';

export default function Settings({ settings, currency, onSave }) {
  const [form, setForm] = useState({
    shopName: settings.shopName || '',
    currency: settings.currency || 'FCFA',
    monthlyGoal: String(settings.monthlyGoal ?? 0),
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave({
        shopName: form.shopName,
        currency: form.currency,
        monthlyGoal: Number(form.monthlyGoal || 0),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <header className="card-head">
          <div>
            <h2>Boutique et objectif</h2>
            <p className="muted">
              L’objectif mensuel alimente la projection de progression du tableau de bord.
            </p>
          </div>
        </header>

        <form className="form" onSubmit={handleSubmit}>
          <div className="form-row">
            <label className="field">
              <span>Nom de la boutique</span>
              <input value={form.shopName} onChange={update('shopName')} maxLength={80} required />
            </label>
            <label className="field">
              <span>Devise</span>
              <input value={form.currency} onChange={update('currency')} maxLength={12} placeholder="FCFA" />
            </label>
          </div>

          <label className="field">
            <span>Objectif de chiffre d’affaires mensuel ({currency})</span>
            <input
              type="number"
              min="0"
              step="1000"
              value={form.monthlyGoal}
              onChange={update('monthlyGoal')}
            />
          </label>

          <p className="hint muted">
            Objectif actuel : <strong>{formatMoney(Number(form.monthlyGoal || 0), form.currency || currency)}</strong>
          </p>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer l’objectif'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
