import { Response } from "express";
import { db } from "../db/index.js";
import { conversations, participants, users, messages } from "../db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { redis } from "../lib/redis.js";
import { broadcastToUsers } from "../socket.js";

export const getConversations = async (req: any, res: Response) => {
  const userId = req.user.userId;

  try {
    const userConvs = await db.query.participants.findMany({
      where: eq(participants.userId, userId),
    });
    
    const convDetails = await Promise.all(userConvs.map(async (p) => {
      const conv = await db.query.conversations.findFirst({
        where: eq(conversations.id, p.convId)
      });
      
      const otherParts = await db.query.participants.findMany({
        where: eq(participants.convId, p.convId)
      });
      
      const otherUserIds = otherParts.filter(op => op.userId !== userId).map(op => op.userId);
      const otherUsers = await Promise.all(otherUserIds.map(id => db.query.users.findFirst({ where: eq(users.id, id) })));

      const lastMsg = await db.query.messages.findFirst({
        where: eq(messages.convId, p.convId),
        orderBy: [desc(messages.createdAt)]
      });

      return {
        ...conv,
        otherUsers: otherUsers.filter(u => u !== undefined),
        lastMessage: lastMsg,
        myStatus: p.status,
        myRole: p.role
      };
    }));

    res.json(convDetails);
  } catch (error) {
    res.status(500).json({ message: "Failed to load conversations" });
  }
};

export const getConversationById = async (req: any, res: Response) => {
  const { id: convId } = req.params;
  const userId = req.user.userId;

  try {
    const part = await db.query.participants.findFirst({
      where: and(eq(participants.convId, convId), eq(participants.userId, userId))
    });

    if (!part) return res.status(403).json({ message: "Access denied" });

    const conv = await db.query.conversations.findFirst({
      where: eq(conversations.id, convId)
    });

    const otherParts = await db.query.participants.findMany({
      where: eq(participants.convId, convId)
    });

    const otherUserIds = otherParts.filter(op => op.userId !== userId).map(op => op.userId);
    const otherUsers = await Promise.all(otherUserIds.map(id => db.query.users.findFirst({ where: eq(users.id, id) })));

    res.json({
      ...conv,
      otherUsers: otherUsers.filter(u => u !== undefined),
      myStatus: part.status,
      myRole: part.role
    });
  } catch (error) {
    res.status(500).json({ message: "Failed to load conversation" });
  }
};

export const createConversation = async (req: any, res: Response) => {
  const { targetUserId } = req.body;
  const userId = req.user.userId;

  if (userId === targetUserId) return res.status(400).json({ message: "Cannot chat with yourself" });

  try {
    const existingP1 = await db.query.participants.findMany({ where: eq(participants.userId, userId) });
    const existingP2 = await db.query.participants.findMany({ where: eq(participants.userId, targetUserId) });
    
    const commonConv = existingP1.find(p1 => 
      existingP2.some(p2 => p2.convId === p1.convId)
    );
    
    if (commonConv) {
        const conv = await db.query.conversations.findFirst({ 
            where: and(eq(conversations.id, commonConv.convId), eq(conversations.type, "dm")) 
        });
        if (conv) return res.json(conv);
    }

    const [newConv] = await db.insert(conversations).values({
      type: "dm",
      createdBy: userId
    }).returning();

    await db.insert(participants).values([
      { convId: newConv.id, userId: userId, status: "active" },
      { convId: newConv.id, userId: targetUserId, status: "active" }
    ]);

    res.status(201).json(newConv);
  } catch (error) {
    res.status(500).json({ message: "Failed to create conversation" });
  }
};

export const createGroup = async (req: any, res: Response) => {
  const { name, userIds } = req.body;
  const creatorId = req.user.userId;

  try {
    const [newGroup] = await db.insert(conversations).values({
      type: "group",
      name,
      createdBy: creatorId
    }).returning();

    await db.insert(participants).values({
      convId: newGroup.id,
      userId: creatorId,
      status: "active",
      role: "admin"
    });

    if (userIds && userIds.length > 0) {
      const partsToInsert = userIds.map((uid: string) => ({
        convId: newGroup.id,
        userId: uid,
        status: "pending",
        role: "member"
      }));
      await db.insert(participants).values(partsToInsert);

      broadcastToUsers(userIds, "INVITE", {
        convId: newGroup.id,
        name,
        invitedBy: creatorId
      });
    }

    res.status(201).json(newGroup);
  } catch (error) {
    res.status(500).json({ message: "Failed to create group" });
  }
};

export const joinGroup = async (req: any, res: Response) => {
  const { id: convId } = req.params;
  const userId = req.user.userId;
  const { action } = req.body;

  try {
    if (action === "accept") {
      await db.update(participants)
        .set({ status: "active" })
        .where(and(eq(participants.convId, convId), eq(participants.userId, userId)));
      
      res.json({ message: "Joined group" });
    } else {
      await db.delete(participants)
        .where(and(eq(participants.convId, convId), eq(participants.userId, userId)));
      
      res.json({ message: "Declined invite" });
    }
  } catch (error) {
    res.status(500).json({ message: "Action failed" });
  }
};

export const getMessages = async (req: any, res: Response) => {
  const { id: convId } = req.params;
  const userId = req.user.userId;

  try {
    const part = await db.query.participants.findFirst({
      where: and(eq(participants.convId, convId), eq(participants.userId, userId))
    });

    if (!part || part.status !== "active") return res.status(403).json({ message: "Access denied" });

    const cacheKey = `chat:${convId}:messages`;
    const cachedMsgs = await redis.zrange(cacheKey, 0, -1);
    
    if (cachedMsgs && cachedMsgs.length > 0) {
      return res.json(cachedMsgs.map(m => typeof m === 'string' ? JSON.parse(m) : m));
    }

    const msgs = await db.query.messages.findMany({
      where: eq(messages.convId, convId),
      orderBy: [desc(messages.createdAt)],
      limit: 50
    });

    const result = msgs.reverse();

    if (result.length > 0) {
      const pipeline = redis.pipeline();
      result.forEach(m => {
        pipeline.zadd(cacheKey, {
          score: new Date(m.createdAt).getTime(),
          member: JSON.stringify(m)
        });
      });
      pipeline.expire(cacheKey, 24 * 60 * 60);
      await pipeline.exec();
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: "Failed to load messages" });
  }
};
