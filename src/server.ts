import express from 'express';
import cors from 'cors';
import { createDashboardRoutes } from './dashboard/routes.js';
import type { DashboardDeps } from './dashboard/controllers.js';
import { logger } from './config/logger.js';
import { getEnv } from './config/env.js';

export interface ServerDeps extends DashboardDeps {}

export function createServer(deps: ServerDeps) {
  const app = express();
  app.disable('x-powered-by');

  const corsOrigin = process.env.CORS_ORIGIN || '*';
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zen-live-music', time: new Date().toISOString() });
  });

  app.use('/api/dashboard', createDashboardRoutes(deps));

  // 404
  app.use((_req, res) => {
    res.status(404).json({ ok: false, error: 'Endpoint tidak ditemukan' });
  });

  // Error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err: err instanceof Error ? err.message : String(err) }, 'Error tak tertangani');
    res.status(500).json({ ok: false, error: 'Kesalahan internal server' });
  });

  return app;
}
