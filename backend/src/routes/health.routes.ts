import { Router } from 'express';

export function createHealthRouter(checkHealth: () => Promise<boolean>): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      await checkHealth();
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch {
      res.status(503).json({ status: 'degraded', database: 'disconnected' });
    }
  });

  return router;
}
