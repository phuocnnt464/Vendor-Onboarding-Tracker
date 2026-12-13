import { DomainError, ERROR_HTTP_STATUS } from '../domain/vendorWorkflow.js';

/** Map mọi lỗi về dạng { error: { code, message, details } } (NETWORK.md mục 5). */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof DomainError) {
    const status = ERROR_HTTP_STATUS[err.code] ?? 400;
    const body = { error: { code: err.code, message: err.message } };
    if (err.details !== undefined) body.error.details = err.details;
    return res.status(status).json(body);
  }

  // JSON body không parse được.
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Request body must be valid JSON.' } });
  }

  console.error(`[${req.method} ${req.originalUrl}]`, err);
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' } });
}

export function apiNotFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found.` } });
}
