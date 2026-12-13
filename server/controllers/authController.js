import crypto from 'node:crypto';
import { DomainError } from '../domain/vendorWorkflow.js';

export function createAuthController({ tokenStore, userModel }) {
  return {
    login(req, res) {
      const { username, password } = req.body ?? {};
      if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
        throw new DomainError('VALIDATION_ERROR', 'Username and password are required.');
      }
      const user = userModel.findByUsernameWithPassword(username.trim().toLowerCase());
      if (!user || user.password !== password) {
        throw new DomainError('INVALID_CREDENTIALS', 'Incorrect username or password.');
      }
      const token = crypto.randomUUID();
      tokenStore.set(token, user.id);
      res.json({ token, user: { id: user.id, username: user.username, name: user.name } });
    },

    logout(req, res) {
      tokenStore.delete(req.token);
      res.status(204).end();
    },

    me(req, res) {
      res.json(req.user);
    },
  };
}
