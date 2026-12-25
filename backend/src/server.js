import http from 'node:http';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { prisma } from './db/prisma.js';
import { createAsyncBallCommentaryHandler } from './services/ai.service.js';
import { createChatService } from './services/chat.service.js';
import { recordNextBall } from './services/match.service.js';
import { startDemoSimulator, stopDemoSimulator } from './simulator/demoSimulator.js';
import { attachMatchWebSocketServer, formatBallEvent } from './websocket/matchSocket.js';

const env = loadEnv();

let wsServer = null;

const handleBallCommentary = createAsyncBallCommentaryHandler({
  db: prisma,
  onCommentaryReady: (commentaryEvent) => {
    if (wsServer) {
      wsServer.broadcastCommentary(commentaryEvent);
    }
  },
});

const onBallCommitted = (result) => {
  if (wsServer) {
    wsServer.broadcastBall(formatBallEvent(result));
  }
  // Fire-and-forget async AI commentary: never blocks live scoring or WS delivery
  void handleBallCommentary(result.ball);
};

const onChatCommitted = (chatDto) => {
  if (wsServer) {
    wsServer.broadcastChat(chatDto);
  }
};

const chatService = createChatService({
  db: prisma,
  onChatCommitted,
});

const app = createApp({
  frontendUrl: env.FRONTEND_URL,
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN,
  nodeEnv: env.NODE_ENV,
  trustProxy: env.TRUST_PROXY,
  chatService,
  onBallCommitted,
  onChatCommitted,
});

const server = http.createServer(app);
wsServer = attachMatchWebSocketServer(server, {
  jwtSecret: env.JWT_SECRET,
  frontendUrl: env.FRONTEND_URL,
  requireAuth: env.WS_REQUIRE_AUTH,
  heartbeatIntervalMs: env.WS_HEARTBEAT_INTERVAL_MS,
  maxConnections: env.WS_MAX_CONNECTIONS,
  onChatMessage: (payload) => chatService.postMessage(payload),
});

server.listen(env.PORT, async () => {
  console.log(`Krikbuzz Live backend listening on port ${env.PORT} (${env.NODE_ENV})`);
  if (!env.RUN_SIMULATOR) {
    console.log('Demo ball simulator disabled via RUN_SIMULATOR=false');
    return;
  }
  try {
    const sim = await startDemoSimulator({
      intervalMs: env.SIMULATOR_INTERVAL_MS,
      onBall: (matchId) => recordNextBall(matchId, null, prisma, onBallCommitted),
    });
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
  if (wsServer) {
    wsServer.close();
  }
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
