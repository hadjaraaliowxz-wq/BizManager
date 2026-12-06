import { badRequest } from './errors.js';
import { createProduct, deleteProduct, listMovements, listProducts, recordMovement, updateProduct } from './catalog.js';
import { buildDashboard } from './dashboard.js';
import { DEFAULT_SETTINGS } from './store.js';
import { parseNumber, parseText } from './validate.js';

export function registerApi(app, store) {
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
  });

  app.get('/api/products', (req, res) => {
    const data = store.read();
    const lowStock = ['1', 'true', 'oui'].includes(String(req.query.lowStock || '').toLowerCase());
    res.json({
      products: listProducts(data, { search: String(req.query.search || ''), lowStock }),
    });
  });

  app.post('/api/products', (req, res) => {
    res.status(201).json({ product: createProduct(store, req.body || {}) });
  });

  app.put('/api/products/:id', (req, res) => {
    res.json({ product: updateProduct(store, req.params.id, req.body || {}) });
  });

  app.delete('/api/products/:id', (req, res) => {
    res.json(deleteProduct(store, req.params.id));
  });

  app.get('/api/movements', (req, res) => {
    const data = store.read();
    const limit = parseNumber(req.query.limit, 'limit', {
      required: false,
      min: 1,
      max: 500,
      integer: true,
      fallback: 50,
    });
    res.json({
      movements: listMovements(data, {
        limit,
        productId: req.query.productId ? String(req.query.productId) : null,
      }),
    });
  });

  app.post('/api/movements', (req, res) => {
    res.status(201).json(recordMovement(store, req.body || {}));
  });

  app.get('/api/dashboard', (req, res) => {
    const days = parseNumber(req.query.days, 'days', {
      required: false,
      min: 1,
      max: 90,
      integer: true,
      fallback: 14,
    });
    const data = store.read();
    res.json({ dashboard: buildDashboard(data, { days }) });
  });

  app.get('/api/settings', (_req, res) => {
    res.json({ settings: store.read().settings });
  });

  app.put('/api/settings', (req, res) => {
    const data = store.read();
    const body = req.body || {};
    const settings = { ...DEFAULT_SETTINGS, ...data.settings };

    if (body.shopName !== undefined) {
      settings.shopName = parseText(body.shopName, 'shopName', { max: 80 });
    }
    if (body.currency !== undefined) {
      settings.currency = parseText(body.currency, 'currency', { max: 12 }) || 'FCFA';
    }
    if (body.monthlyGoal !== undefined) {
      settings.monthlyGoal = parseNumber(body.monthlyGoal, 'monthlyGoal', { min: 0, max: 1e12 });
    }
    if (!settings.shopName) throw badRequest('Le nom de la boutique est obligatoire.');

    data.settings = settings;
    store.save();
    res.json({ settings });
  });
}
