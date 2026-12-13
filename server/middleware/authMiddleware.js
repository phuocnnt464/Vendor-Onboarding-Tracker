import { DomainError } from '../domain/vendorWorkflow.js';

/** Đọc `Authorization: Bearer <token>`, gắn req.user; thiếu/sai token → 401. */
export function createAuthMiddleware({ tokenStore, userModel }) {
  return function authMiddleware(req, _res, next) {
    const header = req.get('authorization') || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    const token = match?.[1]?.trim();
    const userId = token ? tokenStore.get(token) : undefined;
    const user = userId ? userModel.findById(userId) : null;
    if (!user) {
      return next(new DomainError('UNAUTHENTICATED', 'Missing or invalid token. Please sign in.'));
    }
    req.user = user;
    req.token = token;
    next();
  };
}
