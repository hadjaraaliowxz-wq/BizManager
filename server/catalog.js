import crypto from 'node:crypto';
import { badRequest, notFound } from './errors.js';
import { parseDateOnly, parseNumber, parseText, today } from './validate.js';

const keyOf = (value) => String(value || '').slice(0, 10);
const nowIso = () => new Date().toISOString();

function buildMovement({ productId, type, quantity, unitPrice, unitCost, note, date }) {
  return {
    id: crypto.randomUUID(),
    productId,
    type,
    quantity,
    unitPrice,
    unitCost: unitCost ?? 0,
    total: Math.round(quantity * unitPrice * 100) / 100,
    note: note || '',
    date,
    createdAt: nowIso(),
  };
}

/**
 * Validates a product payload. When `existing` is provided only the supplied
 * fields are validated (partial update).
 */
export function normalizeProductInput(body, existing = null) {
  const provided = (key) => body[key] !== undefined && body[key] !== null && body[key] !== '';
  const input = {};

  if (!existing || provided('name')) {
    input.name = parseText(body.name, 'name', { max: 120 });
  }
  if (!existing || provided('category')) {
    input.category = parseText(body.category, 'category', { required: false, max: 80 });
  }
  if (!existing || provided('unit')) {
    input.unit = parseText(body.unit, 'unit', { required: false, max: 24 }) || 'pièce';
  }
  if (!existing || provided('purchasePrice')) {
    input.purchasePrice = parseNumber(body.purchasePrice, 'purchasePrice', { min: 0, max: 1e12 });
  }
  if (!existing || provided('salePrice')) {
    input.salePrice = parseNumber(body.salePrice, 'salePrice', { min: 0, max: 1e12 });
  }
  if (!existing || provided('stock')) {
    input.stock = parseNumber(body.stock, 'stock', { required: false, min: 0, integer: true, max: 1e9, fallback: 0 });
  }
  if (!existing || provided('lowStockThreshold')) {
    input.lowStockThreshold = parseNumber(body.lowStockThreshold, 'lowStockThreshold', {
      required: false,
      min: 0,
      integer: true,
      max: 1e9,
      fallback: 5,
    });
  }
  return input;
}

export function listProducts(data, { search = '', lowStock = false } = {}) {
  const term = search.trim().toLowerCase();
  let products = [...data.products];

  if (term) {
    products = products.filter((product) =>
      [product.name, product.category, product.unit].some((value) =>
        String(value || '').toLowerCase().includes(term),
      ),
    );
  }
  if (lowStock) {
    products = products.filter((product) => product.stock <= product.lowStockThreshold);
  }

  return products.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export function createProduct(store, body) {
  const data = store.read();
  const input = normalizeProductInput(body);
  const timestamp = nowIso();

  const product = {
    id: crypto.randomUUID(),
    name: input.name,
    category: input.category || '',
    unit: input.unit || 'pièce',
    purchasePrice: input.purchasePrice ?? 0,
    salePrice: input.salePrice ?? 0,
    stock: input.stock ?? 0,
    lowStockThreshold: input.lowStockThreshold ?? 5,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  data.products.push(product);
  if (product.stock > 0) {
    data.movements.push(
      buildMovement({
        productId: product.id,
        type: 'in',
        quantity: product.stock,
        unitPrice: product.purchasePrice,
        unitCost: product.purchasePrice,
        note: 'Stock initial',
        date: today(),
      }),
    );
  }
  store.save();
  return product;
}

export function updateProduct(store, id, body) {
  const data = store.read();
  const product = data.products.find((item) => item.id === id);
  if (!product) throw notFound('Produit introuvable.');

  const input = normalizeProductInput(body, product);
  const requestedStock = input.stock;
  delete input.stock;

  const previousStock = product.stock;
  Object.assign(product, input);

  if (requestedStock !== undefined && requestedStock !== previousStock) {
    const difference = requestedStock - previousStock;
    data.movements.push(
      buildMovement({
        productId: product.id,
        type: difference > 0 ? 'in' : 'out',
        quantity: Math.abs(difference),
        unitPrice: difference > 0 ? product.purchasePrice : product.salePrice,
        unitCost: product.purchasePrice,
        note: 'Ajustement manuel',
        date: today(),
      }),
    );
    product.stock = requestedStock;
  }

  product.updatedAt = nowIso();
  store.save();
  return product;
}

export function deleteProduct(store, id) {
  const data = store.read();
  const index = data.products.findIndex((item) => item.id === id);
  if (index === -1) throw notFound('Produit introuvable.');

  data.products.splice(index, 1);
  data.movements = data.movements.filter((movement) => movement.productId !== id);
  store.save();
  return { ok: true };
}

export function recordMovement(store, body) {
  const data = store.read();
  const productId = parseText(body.productId, 'productId', { max: 80 });
  const product = data.products.find((item) => item.id === productId);
  if (!product) throw notFound('Produit introuvable.');

  const type = body.type;
  if (type !== 'in' && type !== 'out') {
    throw badRequest('Le type de mouvement doit être « in » (entrée) ou « out » (sortie).');
  }

  const quantity = parseNumber(body.quantity, 'quantity', { min: 1, integer: true, max: 1e9 });
  const defaultPrice = type === 'in' ? product.purchasePrice : product.salePrice;
  const unitPrice =
    body.unitPrice === undefined || body.unitPrice === null || body.unitPrice === ''
      ? defaultPrice
      : parseNumber(body.unitPrice, 'unitPrice', { min: 0, max: 1e12 });
  const date = parseDateOnly(body.date);
  const note = parseText(body.note, 'note', { required: false, max: 200 });

  if (type === 'out' && quantity > product.stock) {
    throw badRequest(
      `Stock insuffisant : ${product.stock} ${product.unit} disponible(s) pour « ${product.name} ».`,
    );
  }

  const movement = buildMovement({
    productId: product.id,
    type,
    quantity,
    unitPrice,
    unitCost: product.purchasePrice,
    note,
    date,
  });

  product.stock = type === 'in' ? product.stock + quantity : product.stock - quantity;
  product.updatedAt = nowIso();
  data.movements.push(movement);
  store.save();

  return { movement, product };
}

export function listMovements(data, { limit = 50, productId = null } = {}) {
  const byId = new Map(data.products.map((product) => [product.id, product]));
  return data.movements
    .filter((movement) => !productId || movement.productId === productId)
    .slice()
    .sort((a, b) => {
      const byDate = keyOf(b.date).localeCompare(keyOf(a.date));
      if (byDate !== 0) return byDate;
      return String(b.createdAt).localeCompare(String(a.createdAt));
    })
    .slice(0, limit)
    .map((movement) => {
      const product = byId.get(movement.productId);
      return {
        ...movement,
        productName: product?.name || 'Produit supprimé',
        unit: product?.unit || '',
      };
    });
}
