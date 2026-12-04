import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { DashboardController } from './controllers.js';
import type { DashboardDeps } from './controllers.js';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';

/**
 * Middleware autentikasi dashboard.
 * - Jika ADMIN_TOKEN diisi: wajib bearer token.
 * - Jika ADMIN_TOKEN kosong (development): diizinkan dengan peringatan,
 *   karena endpoint dashboard tidak boleh publik tanpa autentikasi.
 */
let authWarned = false;
function authMiddleware(_req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) {
  const token = getEnv().ADMIN_TOKEN;
  const authHeader = _req.headers.authorization;
  const provided = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    if (!authWarned) {
      logger.warn('ADMIN_TOKEN tidak diisi — endpoint dashboard tidak terlindunginya (hanya development)');
      authWarned = true;
    }
    return next();
  }

  if (!token || !provided || provided !== token) {
    return res.status(401).json({ ok: false, error: 'Autentikasi diperlukan' });
  }
  next();
}

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Terlalu banyak permintaan, coba lagi nanti' },
});

export function createDashboardRoutes(deps: DashboardDeps) {
  const router = Router();
  const ctrl = new DashboardController(deps);

  router.use(apiLimiter);
  router.use(authMiddleware);

  router.get('/status', ctrl.status.bind(ctrl));
  router.get('/queue', ctrl.queueList.bind(ctrl));
  router.get('/history', ctrl.history.bind(ctrl));
  router.get('/logs', ctrl.logs.bind(ctrl));
  router.post('/listener/pause', ctrl.pauseListener.bind(ctrl));
  router.post('/listener/resume', ctrl.resumeListener.bind(ctrl));
  router.post('/command', ctrl.runCommand.bind(ctrl));

  return router;
}
