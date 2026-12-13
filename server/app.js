import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { config as defaultConfig } from './config.js';
import { createUserModel } from './models/userModel.js';
import { createVendorModel } from './models/vendorModel.js';
import { createVendorEventModel } from './models/vendorEventModel.js';
import { createVendorService } from './services/vendorService.js';
import { createAuthController } from './controllers/authController.js';
import { createVendorController } from './controllers/vendorController.js';
import { createAuthMiddleware } from './middleware/authMiddleware.js';
import { apiNotFound, errorHandler } from './middleware/errorHandler.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createVendorRoutes } from './routes/vendorRoutes.js';

/**
 * Tạo Express app. Tách khỏi index.js để Supertest dùng trực tiếp
 * với database :memory: và đồng hồ cố định.
 */
export function createApp({ db, clock, config = defaultConfig, serveClient = false }) {
  const models = {
    userModel: createUserModel(db),
    vendorModel: createVendorModel(db),
    vendorEventModel: createVendorEventModel(db),
  };
  const tokenStore = new Map(); // token → userId, chỉ trong bộ nhớ

  const vendorService = createVendorService({
    db,
    models,
    clock,
    stuckThresholdDays: config.stuckThresholdDays,
  });
  const authMiddleware = createAuthMiddleware({ tokenStore, userModel: models.userModel });
  const authController = createAuthController({ tokenStore, userModel: models.userModel });
  const vendorController = createVendorController({ vendorService, noteMaxLength: config.noteMaxLength });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.use('/api', createAuthRoutes({ authController, authMiddleware }));
  app.use('/api/vendors', createVendorRoutes({ vendorController, authMiddleware }));
  app.use('/api', apiNotFound);

  // Bản build: phục vụ SPA trên cùng cổng; mọi path không phải /api trả index.html.
  const indexHtml = path.join(config.clientDist, 'index.html');
  if (serveClient && fs.existsSync(indexHtml)) {
    app.use(express.static(config.clientDist));
    app.get('*', (_req, res) => res.sendFile(indexHtml));
  }

  app.use(errorHandler);
  return app;
}
