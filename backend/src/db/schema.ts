import { pgTable, uuid, varchar, text, timestamp, char, pgEnum, primaryKey } from "drizzle-orm/pg-core";

// Enums
export const conversationTypeEnum = pgEnum("conversation_type", ["dm", "group"]);
export const participantStatusEnum = pgEnum("participant_status", ["pending", "active"]);
export const participantRoleEnum = pgEnum("participant_role", ["member", "admin"]);

// Users Table
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  userCode: char("user_code", { length: 4 }).notNull().unique(),
  username: varchar("username", { length: 50 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Conversations Table
export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: conversationTypeEnum("type").default("dm").notNull(),
  name: varchar("name", { length: 100 }), // null if DM
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Participants Table (Many-to-Many between Users and Conversations)
export const participants = pgTable("participants", {
  convId: uuid("conv_id").references(() => conversations.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  status: participantStatusEnum("status").default("pending").notNull(),
  role: participantRoleEnum("role").default("member").notNull(),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.convId, table.userId] }),
}));

// Messages Table
export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  convId: uuid("conv_id").references(() => conversations.id).notNull(),
  senderId: uuid("sender_id").references(() => users.id).notNull(),
  content: text("content"),
  mediaUrl: text("media_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Message Reads Table
export const messageReads = pgTable("message_reads", {
  messageId: uuid("message_id").references(() => messages.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  readAt: timestamp("read_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  pk: primaryKey({ columns: [table.messageId, table.userId] }),
}));
