import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Products from './pages/Products.jsx';
import Movements from './pages/Movements.jsx';
import Settings from './pages/Settings.jsx';
import { formatMoney } from './format.js';

const TABS = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'products', label: 'Produits' },
  { id: 'movements', label: 'Mouvements' },
  { id: 'settings', label: 'Objectif' },
];

const DEFAULT_SETTINGS = { shopName: 'Ma Boutique', currency: 'FCFA', monthlyGoal: 0 };

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  async function refresh() {
    try {
      const [productsRes, dashboardRes, movementsRes, settingsRes] = await Promise.all([
        api.products(),
        api.dashboard(14),
        api.movements(60),
        api.settings(),
      ]);
      setProducts(productsRes.products);
      setDashboard(dashboardRes.dashboard);
      setMovements(movementsRes.movements);
      setSettings(settingsRes.settings);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const currency = settings.currency || 'FCFA';

  async function runAction(action, successMessage) {
    try {
      await action();
      await refresh();
      setToast({ kind: 'success', message: successMessage });
      return true;
    } catch (err) {
      setToast({ kind: 'error', message: err.message });
      throw err;
    }
  }

  const handlers = useMemo(
    () => ({
      saveProduct: (product, id) =>
        runAction(
          () => (id ? api.updateProduct(id, product) : api.createProduct(product)),
          id ? 'Produit mis à jour.' : 'Produit ajouté.',
        ),
      deleteProduct: (id, name) =>
        runAction(() => api.deleteProduct(id), `« ${name} » supprimé.`),
      createMovement: (movement) =>
        runAction(
          () => api.createMovement(movement),
          movement.type === 'in' ? 'Entrée de stock enregistrée.' : 'Sortie de stock enregistrée.',
        ),
      saveSettings: (next) => runAction(() => api.updateSettings(next), 'Objectif enregistré.'),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings],
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            B
          </span>
          <div>
            <h1>BizManager</h1>
            <p className="muted">{settings.shopName}</p>
          </div>
        </div>
        <div className="topbar-meta">
          <span className="pill">{currency}</span>
          {dashboard && (
            <span className="pill pill-soft">
              Stock : {formatMoney(dashboard.totals.stockCostValue, currency)}
            </span>
          )}
        </div>
      </header>

      <nav className="tabs" aria-label="Navigation principale">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === tab ? 'tab active' : 'tab'}
            aria-current={item.id === tab ? 'page' : undefined}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === 'dashboard' && dashboard?.totals.lowStockCount > 0 && (
              <span className="tab-dot" aria-label={`${dashboard.totals.lowStockCount} alertes de stock`} />
            )}
          </button>
        ))}
      </nav>

      {error && (
        <div className="banner banner-error" role="alert">
          Impossible de charger les données : {error}
        </div>
      )}

      <main className="content">
        {tab === 'dashboard' && (
          <Dashboard
            dashboard={dashboard}
            currency={currency}
            loading={loading}
            onOpenProducts={() => setTab('products')}
          />
        )}
        {tab === 'products' && (
          <Products
            products={products}
            currency={currency}
            loading={loading}
            onSave={handlers.saveProduct}
            onDelete={handlers.deleteProduct}
            onMovement={handlers.createMovement}
          />
        )}
        {tab === 'movements' && (
          <Movements
            products={products}
            movements={movements}
            currency={currency}
            onCreate={handlers.createMovement}
          />
        )}
        {tab === 'settings' && (
          <Settings settings={settings} currency={currency} onSave={handlers.saveSettings} />
        )}
      </main>

      <footer className="footer muted">
        BizManager — gestion des produits, du stock et des objectifs pour les petits commerçants.
      </footer>

      {toast && (
        <div className={`toast toast-${toast.kind}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
