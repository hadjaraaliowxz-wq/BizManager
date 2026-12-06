import { useMemo, useState } from 'react';
import ProductForm from '../components/ProductForm.jsx';
import MovementForm from '../components/MovementForm.jsx';
import { formatMoney, marginOf, marginRate } from '../format.js';

export default function Products({ products, currency, loading, onSave, onDelete, onMovement }) {
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [movement, setMovement] = useState(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      [product.name, product.category, product.unit].join(' ').toLowerCase().includes(term),
    );
  }, [products, search]);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(product) {
    setEditing(product);
    setFormOpen(true);
  }

  async function handleDelete(product) {
    const confirmed = window.confirm(`Supprimer « ${product.name} » et son historique de mouvements ?`);
    if (!confirmed) return;
    await onDelete(product.id, product.name);
  }

  return (
    <div className="stack">
      <section className="card">
        <header className="card-head">
          <div>
            <h2>Catalogue produits</h2>
            <p className="muted">
              {products.length} produit(s) · prix d’achat, prix de vente et seuil d’alerte
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            + Nouveau produit
          </button>
        </header>

        <div className="toolbar">
          <input
            className="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un produit, une catégorie…"
            aria-label="Rechercher un produit"
          />
        </div>

        {loading && products.length === 0 ? (
          <p className="empty">Chargement…</p>
        ) : filtered.length === 0 ? (
          <p className="empty">
            {products.length === 0
              ? 'Aucun produit pour l’instant. Ajoutez votre premier article.'
              : 'Aucun produit ne correspond à cette recherche.'}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Produit</th>
                  <th scope="col" className="num">Stock</th>
                  <th scope="col" className="num">Prix d’achat</th>
                  <th scope="col" className="num">Prix de vente</th>
                  <th scope="col" className="num">Marge</th>
                  <th scope="col" className="actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const low = product.stock <= product.lowStockThreshold;
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="cell-title">
                          <strong>{product.name}</strong>
                          {low && (
                            <span className={product.stock <= 0 ? 'badge badge-danger' : 'badge badge-warn'}>
                              {product.stock <= 0 ? 'Rupture' : 'Stock faible'}
                            </span>
                          )}
                        </div>
                        <span className="muted">
                          {product.category || 'Sans catégorie'} · {product.unit}
                        </span>
                      </td>
                      <td className="num">
                        <strong>{product.stock}</strong>
                        <div className="muted">seuil {product.lowStockThreshold}</div>
                      </td>
                      <td className="num">{formatMoney(product.purchasePrice, currency)}</td>
                      <td className="num">{formatMoney(product.salePrice, currency)}</td>
                      <td className="num">
                        {formatMoney(marginOf(product), currency)}
                        <div className="muted">{marginRate(product)} %</div>
                      </td>
                      <td className="actions-col">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-mini"
                            onClick={() => setMovement({ product, type: 'in' })}
                          >
                            Entrée
                          </button>
                          <button
                            type="button"
                            className="btn btn-mini"
                            onClick={() => setMovement({ product, type: 'out' })}
                          >
                            Sortie
                          </button>
                          <button type="button" className="btn btn-mini" onClick={() => openEdit(product)}>
                            Modifier
                          </button>
                          <button
                            type="button"
                            className="btn btn-mini btn-danger"
                            onClick={() => handleDelete(product)}
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formOpen && (
        <ProductForm
          product={editing}
          currency={currency}
          onSubmit={(payload) => onSave(payload, editing?.id)}
          onClose={() => setFormOpen(false)}
        />
      )}

      {movement && (
        <MovementForm
          product={movement.product}
          products={products}
          defaultType={movement.type}
          currency={currency}
          onSubmit={onMovement}
          onClose={() => setMovement(null)}
        />
      )}
    </div>
  );
}
