import http from 'node:http';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { prisma } from './db/prisma.js';
import { createEventBus } from './pubsub/redisPubSub.js';
import {
  createAsyncBallCommentaryHandler,
  createAsyncInningsSummaryHandler,
} from './services/ai.service.js';
import { createChatService } from './services/chat.service.js';
import { recordNextBall } from './services/match.service.js';
import { startDemoSimulator, stopDemoSimulator } from './simulator/demoSimulator.js';
import {
  attachMatchWebSocketServer,
  formatBallEvent,
  formatChatEvent,
} from './websocket/matchSocket.js';

const env = loadEnv();

let wsServer = null;

const eventBus = createEventBus({
  redisUrl: env.REDIS_URL,
  onEvent: (event) => {
    if (!wsServer) return;
    if (event.type === 'ball') {
      wsServer.broadcastBall(event);
    } else if (event.type === 'chat') {
      wsServer.broadcastChat(event);
    } else if (event.type === 'commentary') {
      wsServer.broadcastCommentary(event);
    } else if (event.type === 'innings_summary') {
      wsServer.broadcastInningsSummary(event);
    }
  },
});

const handleBallCommentary = createAsyncBallCommentaryHandler({
  db: prisma,
  onCommentaryReady: (commentaryEvent) => {
    void eventBus.publish(commentaryEvent);
  },
});

const handleInningsSummary = createAsyncInningsSummaryHandler({
  db: prisma,
  onSummaryReady: (summaryEvent) => {
    void eventBus.publish(summaryEvent);
  },
});

const onBallCommitted = (result) => {
  void eventBus.publish(formatBallEvent(result));
  // Fire-and-forget async AI commentary & innings summary: never blocks live scoring
  void handleBallCommentary(result.ball);
  if (result.inningsEnded) {
    void handleInningsSummary({
      match: result.match,
      innings: result.innings,
      cycle: result.cycle,
    });
  }
};

const onChatCommitted = (chatDto) => {
  void eventBus.publish(formatChatEvent(chatDto));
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
  console.log(
    `Krikbuzz Live backend listening on port ${env.PORT} (${env.NODE_ENV})${
      eventBus.isRedisEnabled() ? ' [Redis Pub/Sub enabled]' : ''
    }`
  );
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
    await eventBus.close();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
