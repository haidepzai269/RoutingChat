import { WebSocketServer, WebSocket } from "ws";
import { Server } from "http";
import { verifyAccessToken } from "./utils/token.js";
import { db } from "./db/index.js";
import { messages, participants } from "./db/schema.js";
import { eq } from "drizzle-orm";
import { redis } from "./lib/redis.js";

const userConnections = new Map<string, Set<WebSocket>>();

export const initSocket = (server: Server) => {
  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws, req) => {
    // Parse cookies from headers
    const cookieHeader = req.headers.cookie || "";
    const cookies = cookieHeader.split(";").reduce((acc, c) => {
      const [key, val] = c.trim().split("=");
      if (key && val) acc[key] = val;
      return acc;
    }, {} as any);

    const token = cookies.accessToken;

    if (!token) {
      ws.close(1008, "Token required");
      return;
    }

    try {
      const decoded = verifyAccessToken(token);
      const userId = decoded.userId;

      if (!userConnections.has(userId)) {
        userConnections.set(userId, new Set());
      }
      userConnections.get(userId)!.add(ws);

      ws.on("message", async (data) => {
        try {
          const parsed = JSON.parse(data.toString());
          const { event, payload } = parsed;

          if (event === "SEND_MESSAGE") {
            const { convId, content, mediaUrl } = payload;

            // 1. Persist to DB
            const [newMsg] = await db.insert(messages).values({
              convId,
              senderId: userId,
              content,
              mediaUrl
            }).returning();

            // 2. Cache to Redis (Sorted Set by timestamp)
            const cacheKey = `chat:${convId}:messages`;
            await redis.zadd(cacheKey, {
              score: new Date(newMsg.createdAt).getTime(),
              member: JSON.stringify(newMsg)
            });
            await redis.expire(cacheKey, 24 * 60 * 60); // TTL 24h

            // 3. Get all participants in the conversation
            const parts = await db.query.participants.findMany({
              where: eq(participants.convId, convId)
            });

            // 4. Broadcast to all online participants
            const recipientIds = parts.map(p => p.userId);
            broadcastToUsers(recipientIds, "RECEIVE_MESSAGE", newMsg);
          }

          if (event === "TYPING") {
            const { convId, isTyping } = payload;
            const parts = await db.query.participants.findMany({
              where: eq(participants.convId, convId)
            });
            const recipientIds = parts.map(p => p.userId).filter(id => id !== userId);
            broadcastToUsers(recipientIds, "TYPING_BROADCAST", { convId, userId, isTyping });
          }

        } catch (e) {
          console.error("Socket message error", e);
        }
      });

      ws.on("close", () => {
        userConnections.get(userId)?.delete(ws);
        if (userConnections.get(userId)?.size === 0) {
          userConnections.delete(userId);
        }
      });

    } catch (error) {
      ws.close(1008, "Invalid token");
    }
  });

  return wss;
};

export const sendToUser = (userId: string, event: string, payload: any) => {
  const connections = userConnections.get(userId);
  if (connections) {
    const data = JSON.stringify({ event, payload });
    connections.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });
  }
};

export const broadcastToUsers = (userIds: string[], event: string, payload: any) => {
  userIds.forEach(id => sendToUser(id, event, payload));
};
