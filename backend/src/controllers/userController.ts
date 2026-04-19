import { Request, Response } from "express";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { eq } from "drizzle-orm";

export const getMe = async (req: any, res: Response) => {
  try {
    const user = await db.query.users.findFirst({
      where: eq(users.id, req.user.userId),
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    const { passwordHash, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const updateMe = async (req: any, res: Response) => {
  const { username, bio, avatarUrl } = req.body;
  const userId = req.user.userId;

  try {
    const [updatedUser] = await db.update(users)
      .set({ username, bio, avatarUrl })
      .where(eq(users.id, userId))
      .returning();

    const { passwordHash, ...safeUser } = updatedUser;
    res.json(safeUser);
  } catch (error) {
    res.status(500).json({ message: "Update failed" });
  }
};

export const searchUserByCode = async (req: Request, res: Response) => {
  const { code } = req.query;
  if (!code) return res.status(400).json({ message: "Code is required" });

  try {
    const user = await db.query.users.findFirst({
      where: eq(users.userCode, String(code).toUpperCase()),
    });

    if (!user) return res.status(404).json({ message: "User not found" });

    res.json({
      id: user.id,
      username: user.username,
      userCode: user.userCode,
      avatarUrl: user.avatarUrl,
    });
  } catch (error) {
    res.status(500).json({ message: "Search failed" });
  }
};
