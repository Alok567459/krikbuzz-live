import jwt from 'jsonwebtoken';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';

const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ping') }),
  z.object({
    type: z.literal('chat'),
    text: z.string().trim().min(1).max(500),
  }),
]);

/**
 * Formats a persisted chat message into the standard WS chat event.
 */
export function formatChatEvent(chatDto) {
  return {
    type: 'chat',
    id: chatDto.id,
    matchId: chatDto.matchId,
    userId: chatDto.userId,
    userName: chatDto.userName,
    text: chatDto.text,
    createdAt: chatDto.createdAt,
  };
}

/**
 * Formats a persisted ball + innings + match snapshot into the standard WS ball event.
 */
export function formatBallEvent({ ball, innings, match, predictionScoredCount = 0 }) {
  return {
    type: 'ball',
    seq: ball.sequenceNumber,
    id: ball.id,
    matchId: ball.matchId,
    inningsNumber: ball.inningsNumber,
    sequenceNumber: ball.sequenceNumber,
    overNumber: ball.overNumber,
    ballNumber: ball.ballNumber,
    runsScored: ball.runsScored,
    extraRuns: ball.extraRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    isLegalDelivery: ball.isLegalDelivery,
    commentary: ball.commentary,
    createdAt: ball.createdAt,
    predictionScoredCount,
    scoreboard: innings
      ? {
          inningsNumber: innings.inningsNumber,
          battingTeam: innings.battingTeam,
          bowlingTeam: innings.bowlingTeam,
          totalRuns: innings.totalRuns,
          totalWickets: innings.totalWickets,
          legalBalls: innings.legalBalls,
          extras: innings.extras,
          overs: innings.overs,
          runRate: innings.runRate,
          isCompleted: innings.isCompleted,
        }
      : null,
    match: match
      ? {
          id: match.id,
          status: match.status,
          currentInnings: match.currentInnings,
          targetRuns: match.targetRuns,
        }
      : null,
  };
}

function rejectUpgrade(socket, statusCode, statusText) {
  socket.write(`HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

function extractToken(req, url) {
  const queryToken = url.searchParams.get('token');
  if (queryToken) return queryToken.trim();

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Attaches the native `ws` WebSocket server to an HTTP server at `/ws`.
 * Implements:
 * - Origin, JWT, matchId, and `since` validation on upgrade
 * - Connection & message size/rate limits
 * - Heartbeat ping/pong & cleanup
 * - Race-free subscribe-first -> buffer-live -> replay-history -> drain-buffer
 */
export function attachMatchWebSocketServer(
  httpServer,
  {
    jwtSecret,
    frontendUrl,
    requireAuth = false,
    heartbeatIntervalMs = 30000,
    maxConnections = 500,
    maxMessagesPerWindow = 20,
    messageWindowMs = 10000,
    onChatMessage = null,
    findMatchById = (id) =>
      prisma.match.findUnique({ where: { id }, select: { id: true } }),
    getBallsSince = (matchId, sinceSeq) =>
      prisma.ball.findMany({
        where: { matchId, sequenceNumber: { gt: sinceSeq } },
        orderBy: { sequenceNumber: 'asc' },
      }),
  }
) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024, // 16KB max incoming message size
  });

  // matchId -> Set<ClientState>
  const rooms = new Map();
  let totalConnections = 0;

  function addClientToRoom(matchId, clientState) {
    if (!rooms.has(matchId)) {
      rooms.set(matchId, new Set());
    }
    rooms.get(matchId).add(clientState);
  }

  function removeClient(clientState) {
    if (clientState.cleanedUp) return;
    clientState.cleanedUp = true;
    totalConnections = Math.max(0, totalConnections - 1);

    const room = rooms.get(clientState.matchId);
    if (room) {
      room.delete(clientState);
      if (room.size === 0) {
        rooms.delete(clientState.matchId);
      }
    }
  }

  function sendBallToClient(clientState, serialized, seq) {
    if (seq <= clientState.lastSentSeq) return;
    if (clientState.ws.readyState !== WebSocket.OPEN) return;

    clientState.ws.send(serialized);
    clientState.lastSentSeq = seq;
  }

  /**
   * Broadcasts a committed ball event to all clients subscribed to `matchId`.
   */
  function broadcastBall(event) {
    const matchId = event.matchId;
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;

    const serialized = JSON.stringify(event);

    for (const clientState of room) {
      if (clientState.mode === 'replaying') {
        clientState.buffer.push({ seq: event.seq, serialized });
      } else {
        sendBallToClient(clientState, serialized, event.seq);
      }
    }
  }

  /**
   * Broadcasts a moderated & persisted chat message to all clients in `matchId`.
   */
  function broadcastChat(chatDto) {
    const room = rooms.get(chatDto.matchId);
    if (!room || room.size === 0) return;

    const serialized = JSON.stringify(formatChatEvent(chatDto));
    for (const clientState of room) {
      if (clientState.ws.readyState === WebSocket.OPEN) {
        clientState.ws.send(serialized);
      }
    }
  }

  /**
   * Broadcasts an asynchronous AI ball commentary update to all clients in `matchId`.
   */
  function broadcastCommentary(commentaryEvent) {
    const room = rooms.get(commentaryEvent.matchId);
    if (!room || room.size === 0) return;

    const serialized = JSON.stringify(commentaryEvent);
    for (const clientState of room) {
      if (clientState.ws.readyState === WebSocket.OPEN) {
        clientState.ws.send(serialized);
      }
    }
  }

  /**
   * Broadcasts a completed innings AI summary to all clients in `matchId`.
   */
  function broadcastInningsSummary(summaryEvent) {
    const room = rooms.get(summaryEvent.matchId);
    if (!room || room.size === 0) return;

    const serialized = JSON.stringify(summaryEvent);
    for (const clientState of room) {
      if (clientState.ws.readyState === WebSocket.OPEN) {
        clientState.ws.send(serialized);
      }
    }
  }

  async function handleUpgrade(req, socket, head) {
    let url;
    try {
      url = new URL(req.url || '', 'http://localhost');
    } catch {
      return rejectUpgrade(socket, 400, 'Bad Request');
    }

    if (url.pathname !== '/ws') {
      return rejectUpgrade(socket, 404, 'Not Found');
    }

    // Strict origin check for browser connections
    const origin = req.headers.origin;
    if (origin && frontendUrl && origin !== frontendUrl) {
      return rejectUpgrade(socket, 403, 'Forbidden');
    }

    // Global connection limit
    if (totalConnections >= maxConnections) {
      return rejectUpgrade(socket, 503, 'Service Unavailable');
    }

    // Validate matchId
    const matchId = url.searchParams.get('matchId')?.trim() || '';
    if (!matchId || matchId.length > 100) {
      return rejectUpgrade(socket, 400, 'Bad Request');
    }

    // Validate `since` sequence parameter
    const sinceParam = url.searchParams.get('since');
    let sinceSeq = 0;
    if (sinceParam !== null && sinceParam !== '') {
      if (!/^\d+$/.test(sinceParam)) {
        return rejectUpgrade(socket, 400, 'Bad Request');
      }
      sinceSeq = Number(sinceParam);
      if (!Number.isSafeInteger(sinceSeq) || sinceSeq < 0) {
        return rejectUpgrade(socket, 400, 'Bad Request');
      }
    }

    // Authenticate JWT when provided or required
    const token = extractToken(req, url);
    let user = null;
    if (token) {
      try {
        const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
        if (!payload?.sub || (payload?.role !== 'fan' && payload?.role !== 'admin')) {
          return rejectUpgrade(socket, 401, 'Unauthorized');
        }
        user = { id: payload.sub, role: payload.role };
      } catch {
        return rejectUpgrade(socket, 401, 'Unauthorized');
      }
    } else if (requireAuth) {
      return rejectUpgrade(socket, 401, 'Unauthorized');
    }

    // Verify match exists in database
    let match;
    try {
      match = await findMatchById(matchId);
    } catch {
      return rejectUpgrade(socket, 500, 'Internal Server Error');
    }

    if (!match) {
      return rejectUpgrade(socket, 404, 'Not Found');
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, { matchId, sinceSeq, user });
    });
  }

  httpServer.on('upgrade', handleUpgrade);

  wss.on('connection', async (ws, { matchId, sinceSeq, user }) => {
    totalConnections += 1;

    const clientState = {
      ws,
      matchId,
      user,
      mode: 'replaying',
      lastSentSeq: sinceSeq,
      buffer: [],
      isAlive: true,
      cleanedUp: false,
      msgCount: 0,
      msgWindowStart: Date.now(),
    };

    // 1. Subscribe FIRST so any live ball committed during replay is buffered
    addClientToRoom(matchId, clientState);

    ws.on('pong', () => {
      clientState.isAlive = true;
    });

    ws.on('message', async (raw) => {
      const now = Date.now();
      if (now - clientState.msgWindowStart > messageWindowMs) {
        clientState.msgWindowStart = now;
        clientState.msgCount = 0;
      }
      clientState.msgCount += 1;
      if (clientState.msgCount > maxMessagesPerWindow) {
        ws.close(1008, 'Rate limit exceeded');
        return;
      }

      try {
        const parsed = JSON.parse(raw.toString('utf8'));
        const validated = clientMessageSchema.safeParse(parsed);
        if (!validated.success) {
          ws.close(1008, 'Invalid message format');
          return;
        }
        if (validated.data.type === 'ping' && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong' }));
          return;
        }
        if (validated.data.type === 'chat') {
          if (!clientState.user) {
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'chat_error',
                  statusCode: 401,
                  error: 'Authentication required to send chat messages',
                })
              );
            }
            return;
          }
          if (typeof onChatMessage === 'function') {
            try {
              await onChatMessage({
                userId: clientState.user.id,
                matchId: clientState.matchId,
                text: validated.data.text,
              });
            } catch (err) {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'chat_error',
                    statusCode: err?.statusCode ?? 400,
                    error: err?.message ?? 'Failed to send chat message',
                  })
                );
              }
            }
          }
        }
      } catch {
        ws.close(1008, 'Malformed JSON');
      }
    });

    ws.on('close', () => removeClient(clientState));
    ws.on('error', () => removeClient(clientState));

    // 2. Replay missed historical balls from DB
    try {
      const missedBalls = await getBallsSince(matchId, sinceSeq);
      if (clientState.cleanedUp || ws.readyState !== WebSocket.OPEN) {
        return;
      }

      for (const ball of missedBalls) {
        const event = formatBallEvent({ ball });
        sendBallToClient(clientState, JSON.stringify(event), event.seq);
      }

      // 3. Atomically drain buffered live events (deduplicating any overlap with DB replay)
      clientState.buffer.sort((a, b) => a.seq - b.seq);
      for (const item of clientState.buffer) {
        sendBallToClient(clientState, item.serialized, item.seq);
      }
      clientState.buffer = [];
      clientState.mode = 'live';
    } catch {
      removeClient(clientState);
      if (ws.readyState === WebSocket.OPEN) {
        ws.close(1011, 'Replay failed');
      }
    }
  });

  // Heartbeat interval to detect and clean up stale clients
  const heartbeatTimer = setInterval(() => {
    for (const room of rooms.values()) {
      for (const clientState of room) {
        if (!clientState.isAlive) {
          removeClient(clientState);
          clientState.ws.terminate();
          continue;
        }
        clientState.isAlive = false;
        if (clientState.ws.readyState === WebSocket.OPEN) {
          clientState.ws.ping();
        }
      }
    }
  }, heartbeatIntervalMs);

  function close() {
    clearInterval(heartbeatTimer);
    httpServer.off('upgrade', handleUpgrade);
    for (const room of rooms.values()) {
      for (const clientState of room) {
        clientState.ws.terminate();
      }
    }
    rooms.clear();
    totalConnections = 0;
    wss.close();
  }

  return {
    wss,
    broadcastBall,
    broadcastChat,
    broadcastCommentary,
    broadcastInningsSummary,
    close,
    getStats: () => ({
      totalConnections,
      roomCount: rooms.size,
      getRoomSize: (matchId) => rooms.get(matchId)?.size ?? 0,
    }),
  };
}
