import express from 'express';
import { errorHandler } from './errors.js';
import { registerApi } from './routes.js';

export function createApp({ store }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '200kb' }));

  registerApi(app, store);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Ressource introuvable.' });
  });

  app.use(errorHandler);
  return app;
}
