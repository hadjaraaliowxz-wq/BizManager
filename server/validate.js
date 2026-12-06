import { badRequest } from './errors.js';

export function parseText(value, field, { required = true, max = 120, fallback = '' } = {}) {
  if (value === undefined || value === null) {
    if (required) throw badRequest(`Le champ « ${field} » est obligatoire.`);
    return fallback;
  }
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw badRequest(`Le champ « ${field} » doit être un texte.`);
  }
  const text = String(value).trim();
  if (required && text.length === 0) {
    throw badRequest(`Le champ « ${field} » est obligatoire.`);
  }
  if (text.length > max) {
    throw badRequest(`Le champ « ${field} » ne doit pas dépasser ${max} caractères.`);
  }
  return text;
}

export function parseNumber(
  value,
  field,
  { required = true, min = 0, max = Number.MAX_SAFE_INTEGER, integer = false, fallback = 0 } = {},
) {
  if (value === undefined || value === null || value === '') {
    if (required) throw badRequest(`Le champ « ${field} » est obligatoire.`);
    return fallback;
  }
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  if (!Number.isFinite(number)) {
    throw badRequest(`Le champ « ${field} » doit être un nombre.`);
  }
  if (integer && !Number.isInteger(number)) {
    throw badRequest(`Le champ « ${field} » doit être un nombre entier.`);
  }
  if (number < min) {
    throw badRequest(`Le champ « ${field} » doit être supérieur ou égal à ${min}.`);
  }
  if (number > max) {
    throw badRequest(`Le champ « ${field} » est trop élevé.`);
  }
  return number;
}

export function parseDateOnly(value, { fallback = today() } = {}) {
  if (value === undefined || value === null || value === '') return fallback;
  const raw = String(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw badRequest('La date doit être au format AAAA-MM-JJ.');
  }
  const date = new Date(`${raw}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw badRequest('Date invalide.');
  return raw;
}

export function today(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function parseId(value, field = 'id') {
  return parseText(value, field, { max: 80 });
}
