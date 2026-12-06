import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createApp } from './app.js';
import { Store } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataFile = process.env.DATA_FILE || path.join(rootDir, 'data', 'bizmanager.json');
const distDir = path.join(rootDir, 'dist');
const port = Number(process.env.PORT) || 3000;

const app = createApp({ store: new Store(dataFile) });

if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  console.warn('[bizmanager] dist/ introuvable — lancez « npm run build » pour servir l’interface.');
}

app.listen(port, '0.0.0.0', () => {
  console.log(`[bizmanager] serveur prêt sur http://0.0.0.0:${port}`);
});
