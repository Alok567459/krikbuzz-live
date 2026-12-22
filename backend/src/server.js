import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { prisma } from './db/prisma.js';
import { startDemoSimulator, stopDemoSimulator } from './simulator/demoSimulator.js';

const env = loadEnv();
const app = createApp({
  frontendUrl: env.FRONTEND_URL,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  nodeEnv: env.NODE_ENV,
});

const server = app.listen(env.PORT, async () => {
  console.log(`Krikbuzz Live backend listening on port ${env.PORT} (${env.NODE_ENV})`);
  try {
    const sim = await startDemoSimulator({ intervalMs: env.SIMULATOR_INTERVAL_MS });
    if (sim.started) {
      console.log(`Demo ball simulator started (interval: ${env.SIMULATOR_INTERVAL_MS}ms)`);
    }
  } catch (err) {
    console.error('[DemoSimulator] Failed to start:', err?.message || err);
  }
});

function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  stopDemoSimulator();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
