export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const badRequest = (message) => new HttpError(400, message);
export const notFound = (message) => new HttpError(404, message);

export function errorHandler(error, _req, res, _next) {
  const status = error instanceof HttpError ? error.status : 500;
  if (status >= 500) console.error('[bizmanager]', error);
  res.status(status).json({
    error: status >= 500 ? 'Erreur interne du serveur.' : error.message,
  });
}
