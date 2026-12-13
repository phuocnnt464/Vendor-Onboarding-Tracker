import { Router } from 'express';

export function createVendorRoutes({ vendorController, authMiddleware }) {
  const router = Router();
  router.use(authMiddleware);
  router.get('/', vendorController.list);
  router.get('/:id/events', vendorController.events);
  router.post('/:id/stage', vendorController.changeStage);
  router.post('/:id/status', vendorController.changeStatus);
  return router;
}
