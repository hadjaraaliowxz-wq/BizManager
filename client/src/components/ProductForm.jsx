import { useState } from 'react';
import Modal from './Modal.jsx';
import { formatMoney } from '../format.js';

const EMPTY = {
  name: '',
  category: '',
  unit: 'pièce',
  purchasePrice: '',
  salePrice: '',
  stock: '0',
  lowStockThreshold: '5',
};

export default function ProductForm({ product, currency, onSubmit, onClose }) {
  const [form, setForm] = useState(
    product
      ? {
          name: product.name,
          category: product.category || '',
          unit: product.unit || 'pièce',
          purchasePrice: String(product.purchasePrice),
          salePrice: String(product.salePrice),
          stock: String(product.stock),
          lowStockThreshold: String(product.lowStockThreshold),
        }
      : EMPTY,
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const margin =
    (Number(form.salePrice) || 0) - (Number(form.purchasePrice) || 0);
  const marginRate = Number(form.salePrice) > 0 ? Math.round((margin / Number(form.salePrice)) * 1000) / 10 : 0;

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        name: form.name,
        category: form.category,
        unit: form.unit,
        purchasePrice: Number(form.purchasePrice || 0),
        salePrice: Number(form.salePrice || 0),
        stock: Number(form.stock || 0),
        lowStockThreshold: Number(form.lowStockThreshold || 0),
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={product ? 'Modifier le produit' : 'Nouveau produit'} onClose={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Nom du produit *</span>
          <input
            value={form.name}
            onChange={update('name')}
            placeholder="Sac de riz 25 kg"
            maxLength={120}
            required
            autoFocus
          />
        </label>

        <div className="form-row">
          <label className="field">
            <span>Catégorie</span>
            <input value={form.category} onChange={update('category')} placeholder="Céréales" maxLength={80} />
          </label>
          <label className="field">
            <span>Unité</span>
            <input value={form.unit} onChange={update('unit')} placeholder="sac, kg, pièce" maxLength={24} />
          </label>
        </div>

        <div className="form-row">
          <label className="field">
            <span>Prix d’achat ({currency})</span>
            <input type="number" min="0" step="1" value={form.purchasePrice} onChange={update('purchasePrice')} placeholder="0" />
          </label>
          <label className="field">
            <span>Prix de vente ({currency})</span>
            <input type="number" min="0" step="1" value={form.salePrice} onChange={update('salePrice')} placeholder="0" />
          </label>
        </div>

        <p className="hint muted">
          Marge unitaire : <strong>{formatMoney(margin, currency)}</strong> ({marginRate} %)
        </p>

        <div className="form-row">
          <label className="field">
            <span>{product ? 'Stock actuel (ajustement tracé)' : 'Stock initial'}</span>
            <input type="number" min="0" step="1" value={form.stock} onChange={update('stock')} />
          </label>
          <label className="field">
            <span>Seuil d’alerte</span>
            <input type="number" min="0" step="1" value={form.lowStockThreshold} onChange={update('lowStockThreshold')} />
          </label>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
