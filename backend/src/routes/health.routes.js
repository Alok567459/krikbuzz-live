import { Router } from 'express';

const router = Router();

/**
 * GET /api/health
 * Returns exact health check contract: { "status": "ok" }
 */
router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

export default router;
