import { useState } from 'react';
import Modal from './Modal.jsx';
import { formatMoney, todayKey } from '../format.js';

export default function MovementForm({ product, products, defaultType = 'in', currency, onSubmit, onClose }) {
  const list = products || [];
  const [productId, setProductId] = useState(product?.id || list[0]?.id || '');
  const [type, setType] = useState(defaultType);
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const selected = list.find((item) => item.id === productId);
  const defaultPrice = type === 'in' ? selected?.purchasePrice : selected?.salePrice;
  const effectivePrice = unitPrice === '' ? defaultPrice || 0 : Number(unitPrice);
  const total = (Number(quantity) || 0) * effectivePrice;

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        productId,
        type,
        quantity: Number(quantity || 0),
        unitPrice: unitPrice === '' ? undefined : Number(unitPrice),
        date,
        note,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (list.length === 0) {
    return (
      <Modal title="Nouveau mouvement" onClose={onClose}>
        <p className="empty">Ajoutez d’abord un produit pour enregistrer un mouvement de stock.</p>
        <div className="form-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Fermer
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Nouveau mouvement de stock" onClose={onClose}>
      <form className="form" onSubmit={handleSubmit}>
        <label className="field">
          <span>Produit</span>
          <select value={productId} onChange={(event) => setProductId(event.target.value)} required>
            {list.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — stock {item.stock} {item.unit}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="segmented">
          <legend className="sr-only">Type de mouvement</legend>
          <button
            type="button"
            className={type === 'in' ? 'segment active' : 'segment'}
            onClick={() => setType('in')}
          >
            Entrée (achat)
          </button>
          <button
            type="button"
            className={type === 'out' ? 'segment active' : 'segment'}
            onClick={() => setType('out')}
          >
            Sortie (vente)
          </button>
        </fieldset>

        <div className="form-row">
          <label className="field">
            <span>Quantité *</span>
            <input
              type="number"
              min="1"
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Prix unitaire ({currency})</span>
            <input
              type="number"
              min="0"
              step="1"
              value={unitPrice}
              onChange={(event) => setUnitPrice(event.target.value)}
              placeholder={String(defaultPrice ?? 0)}
            />
          </label>
        </div>

        <div className="form-row">
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
          <label className="field">
            <span>Note</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Client, fournisseur…"
              maxLength={200}
            />
          </label>
        </div>

        <p className="hint muted">
          Montant total : <strong>{formatMoney(total, currency)}</strong>
        </p>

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
