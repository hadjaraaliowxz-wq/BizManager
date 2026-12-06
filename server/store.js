import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_SETTINGS = {
  shopName: 'Ma Boutique',
  currency: 'FCFA',
  monthlyGoal: 500000,
};

export function emptyData() {
  return {
    products: [],
    movements: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/**
 * Minimal JSON document store with atomic writes.
 * A file path of ':memory:' keeps everything in RAM (used by tests).
 */
export class Store {
  constructor(filePath) {
    this.filePath = filePath || ':memory:';
    this.data = null;
  }

  read() {
    if (!this.data) this.load();
    return this.data;
  }

  load() {
    if (this.filePath === ':memory:') {
      this.data = emptyData();
      return this.data;
    }

    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      this.data = {
        products: Array.isArray(parsed.products) ? parsed.products : [],
        movements: Array.isArray(parsed.movements) ? parsed.movements : [],
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.data = emptyData();
    }
    return this.data;
  }

  save() {
    if (!this.data) this.load();
    if (this.filePath === ':memory:') return this.data;

    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.filePath);
    return this.data;
  }

  replace(data) {
    this.data = {
      products: Array.isArray(data.products) ? data.products : [],
      movements: Array.isArray(data.movements) ? data.movements : [],
      settings: { ...DEFAULT_SETTINGS, ...(data.settings || {}) },
    };
    return this.save();
  }
}
