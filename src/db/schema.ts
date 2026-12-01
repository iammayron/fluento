import { integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";
import type { Level, Teacher, TeacherId } from "@/config/teachers";
import type { PlacementResult } from "@/config/placement";
import type { Message } from "@/store/chat";

/** Everything the student sets in the app. Every field optional: missing ones fall back to the store defaults. */
export interface Prefs {
  level?: Level;
  autoPlay?: boolean;
  playbackRate?: number;
  uiLang?: "pt" | "en";
  micId?: string;
  speakerId?: string;
  showTranslations?: boolean;
  activeTeacher?: TeacherId;
  activeConversationId?: string | null;
  /** Language of the teacher-builder assistant chat. */
  assistantLang?: "pt" | "en";
}

// --- Auth.js tables (shape required by @auth/drizzle-adapter) ---

export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  prefs: jsonb("prefs").$type<Prefs>().notNull().default({}),
  placement: jsonb("placement").$type<PlacementResult>(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

/** Auth sessions (login cookies). Chat sessions are `conversations`. */
export const sessions = pgTable("sessions", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// --- App tables ---

/** One chat with one teacher (the client's `Session`). Messages keep the client shape as-is. */
export const conversations = pgTable("conversations", {
  id: uuid("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  teacherId: text("teacher_id").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).notNull(),
  messages: jsonb("messages").$type<Message[]>().notNull().default([]),
});

/** A user's own teachers. Seed teachers (src/config/seed-teachers.json) are shared and never stored here. */
export const teachers = pgTable(
  "teachers",
  {
    id: text("id").notNull(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    data: jsonb("data").$type<Teacher>().notNull(),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.id] })],
);
