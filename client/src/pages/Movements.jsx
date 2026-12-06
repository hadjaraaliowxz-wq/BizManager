import { useState } from 'react';
import MovementForm from '../components/MovementForm.jsx';
import { formatDate, formatMoney, formatNumber } from '../format.js';

export default function Movements({ products, movements, currency, onCreate }) {
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="stack">
      <section className="card">
        <header className="card-head">
          <div>
            <h2>Mouvements de stock</h2>
            <p className="muted">Chaque entrée ou sortie met à jour le stock et reste tracée.</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
            + Nouveau mouvement
          </button>
        </header>

        {movements.length === 0 ? (
          <p className="empty">Aucun mouvement enregistré pour le moment.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Produit</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="num">Quantité</th>
                  <th scope="col" className="num">Prix unitaire</th>
                  <th scope="col" className="num">Montant</th>
                  <th scope="col">Note</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{formatDate(movement.date)}</td>
                    <td>
                      <strong>{movement.productName}</strong>
                    </td>
                    <td>
                      <span className={movement.type === 'in' ? 'badge badge-in' : 'badge badge-out'}>
                        {movement.type === 'in' ? 'Entrée' : 'Sortie'}
                      </span>
                    </td>
                    <td className="num">
                      {movement.type === 'in' ? '+' : '−'}
                      {formatNumber(movement.quantity)} {movement.unit}
                    </td>
                    <td className="num">{formatMoney(movement.unitPrice, currency)}</td>
                    <td className="num">
                      <strong>{formatMoney(movement.total, currency)}</strong>
                    </td>
                    <td className="muted">{movement.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <MovementForm
          products={products}
          currency={currency}
          onSubmit={onCreate}
          onClose={() => setFormOpen(false)}
        />
      )}
    </div>
  );
}
