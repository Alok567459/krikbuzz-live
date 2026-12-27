import { EventEmitter } from 'node:events';
import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { loadEnv } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { createEventBus } from '../src/pubsub/redisPubSub.js';
import {
  createAsyncInningsSummaryHandler,
  generateInningsSummary,
} from '../src/services/ai.service.js';
import { recordNextBall } from '../src/services/match.service.js';
import {
  attachMatchWebSocketServer,
  formatBallEvent,
} from '../src/websocket/matchSocket.js';

const env = loadEnv();
const G1_MATCH_ID = `g1-match-${Date.now()}`;

/**
 * In-memory Redis Pub/Sub broker implementing the ioredis EventEmitter API
 * so multi-instance Pub/Sub + disconnect/reconnect can be tested deterministically.
 */
function createMockRedisBroker() {
  const subscribers = new Set();

  function createClient() {
    const emitter = new EventEmitter();
    let subscribedChannel = null;
    let connected = true;

    queueMicrotask(() => {
      emitter.emit('ready');
    });

    emitter.subscribe = async (channel) => {
      subscribedChannel = channel;
      subscribers.add({ channel, emitter });
      return 1;
    };

    emitter.publish = async (channel, payload) => {
      if (!connected) {
        throw new Error('Connection is closed');
      }
      for (const sub of subscribers) {
        if (sub.channel === channel) {
          sub.emitter.emit('message', channel, payload);
        }
      }
      return subscribers.size;
    };

    emitter.simulateDisconnect = () => {
      connected = false;
      emitter.emit('close');
    };

    emitter.simulateReconnect = () => {
      connected = true;
      emitter.emit('ready');
    };

    emitter.quit = async () => {
      connected = false;
      for (const sub of subscribers) {
        if (sub.emitter === emitter) {
          subscribers.delete(sub);
        }
      }
      return 'OK';
    };

    emitter.disconnect = emitter.quit;
    return emitter;
  }

  return { createClient };
}

describe('Phase 11: G1 Redis Pub/Sub Scaling & G2 AI Innings Summary', () => {
  beforeAll(async () => {
    await prisma.match.create({
      data: {
        id: G1_MATCH_ID,
        title: 'IND vs NZ — G1/G2 Test',
        teamA: 'IND',
        teamB: 'NZ',
        format: 'T1',
        oversLimit: 1,
        status: 'live',
        currentInnings: 1,
      },
    });
    await prisma.innings.create({
      data: {
        matchId: G1_MATCH_ID,
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'NZ',
      },
    });
  });

  afterAll(async () => {
    await prisma.match.deleteMany({ where: { id: G1_MATCH_ID } });
    await prisma.$disconnect();
  });

  it('G1: publishes from Instance A and broadcasts to WS clients on Instance B without duplicates or out-of-order events', async () => {
    const broker = createMockRedisBroker();

    const serverA = http.createServer();
    const serverB = http.createServer();

    let wsA;
    let wsB;

    const busA = createEventBus({
      redisUrl: 'redis://mock:6379',
      createRedisClient: () => broker.createClient(),
      onEvent: (evt) => {
        if (evt.type === 'ball') wsA?.broadcastBall(evt);
      },
    });

    const busB = createEventBus({
      redisUrl: 'redis://mock:6379',
      createRedisClient: () => broker.createClient(),
      onEvent: (evt) => {
        if (evt.type === 'ball') wsB?.broadcastBall(evt);
      },
    });

    wsA = attachMatchWebSocketServer(serverA, {
      jwtSecret: env.JWT_SECRET,
      frontendUrl: env.FRONTEND_URL,
    });
    wsB = attachMatchWebSocketServer(serverB, {
      jwtSecret: env.JWT_SECRET,
      frontendUrl: env.FRONTEND_URL,
    });

    await new Promise((r) => serverA.listen(0, '127.0.0.1', r));
    await new Promise((r) => serverB.listen(0, '127.0.0.1', r));

    const portB = serverB.address().port;
    const clientOnB = new WebSocket(`ws://127.0.0.1:${portB}/ws?matchId=${G1_MATCH_ID}&since=0`);
    const receivedOnB = [];
    clientOnB.on('message', (raw) => receivedOnB.push(JSON.parse(raw.toString('utf8'))));
    await new Promise((r) => clientOnB.once('open', r));

    // Instance A records Ball 1 & publishes via Redis Pub/Sub
    const res1 = await recordNextBall(G1_MATCH_ID, { runsScored: 4 }, prisma, (r) => {
      void busA.publish(formatBallEvent(r));
    });

    // Duplicate publish of same sequence must be deduplicated by busB
    await busA.publish(formatBallEvent(res1));

    // Instance A records Ball 2
    await recordNextBall(G1_MATCH_ID, { runsScored: 6 }, prisma, (r) => {
      void busA.publish(formatBallEvent(r));
    });

    const start = Date.now();
    while (receivedOnB.length < 2 && Date.now() - start < 2000) {
      await new Promise((r) => setTimeout(r, 15));
    }

    expect(receivedOnB.map((m) => m.seq)).toEqual([1, 2]);
    expect(receivedOnB[0].runsScored).toBe(4);
    expect(receivedOnB[1].runsScored).toBe(6);

    clientOnB.close();
    wsA.close();
    wsB.close();
    await busA.close();
    await busB.close();
    await new Promise((r) => serverA.close(r));
    await new Promise((r) => serverB.close(r));
  });

  it('G1: handles Redis disconnection gracefully and falls back locally without crashing', async () => {
    const clients = [];
    const received = [];
    const bus = createEventBus({
      redisUrl: 'redis://mock:6379',
      createRedisClient: () => {
        const c = new EventEmitter();
        c.subscribe = async () => 1;
        c.publish = async () => {
          throw new Error('Redis down');
        };
        c.quit = async () => 'OK';
        c.disconnect = async () => {};
        clients.push(c);
        return c;
      },
      onEvent: (evt) => received.push(evt),
    });

    // Simulate ready then close
    clients[0].emit('ready');
    expect(bus.getStatus().pubReady).toBe(true);
    clients[0].emit('close');
    expect(bus.getStatus().pubReady).toBe(false);

    // Publish while Redis is down -> falls back to local dispatch
    await bus.publish({ type: 'ball', matchId: G1_MATCH_ID, seq: 10 });
    expect(received).toHaveLength(1);
    expect(received[0].seq).toBe(10);

    await bus.close();
  });

  it('G2: generates AI innings summary with exactly 3 highlights, persists to PostgreSQL, and broadcasts', async () => {
    const summaryResult = await generateInningsSummary(
      {
        inningsNumber: 1,
        battingTeam: 'IND',
        bowlingTeam: 'NZ',
        totalRuns: 18,
        totalWickets: 1,
        overs: '1.0',
        runRate: 18,
        extras: 1,
        fours: 2,
        sixes: 1,
      },
      { apiKey: '' }
    );
    expect(summaryResult.headline).toContain('IND');
    expect(summaryResult.highlights).toHaveLength(3);

    // Complete 1-over Innings 1 (balls 3, 4, 5, 6)
    let lastResult;
    for (let i = 0; i < 4; i++) {
      lastResult = await recordNextBall(G1_MATCH_ID, { runsScored: 2 });
    }
    expect(lastResult.inningsEnded).toBe(true);

    const broadcasted = [];
    const handleSummary = createAsyncInningsSummaryHandler({
      db: prisma,
      onSummaryReady: (evt) => broadcasted.push(evt),
    });

    const event = await handleSummary({
      match: lastResult.match,
      innings: lastResult.innings,
      cycle: lastResult.cycle,
    });

    expect(event).not.toBeNull();
    expect(event.type).toBe('innings_summary');
    expect(event.summary.highlights).toHaveLength(3);
    expect(broadcasted).toHaveLength(1);

    const dbInnings = await prisma.innings.findUnique({
      where: {
        matchId_inningsNumber: { matchId: G1_MATCH_ID, inningsNumber: 1 },
      },
    });
    expect(dbInnings.summary).toEqual(event.summary);
  });
});
