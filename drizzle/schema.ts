// D1 (SQLite-compatible) schema for BreakBite
// This schema mirrors the Supabase/PostgreSQL migrations adapted for D1.
// D1 does not support PostgreSQL ENUMs, triggers, RLS, or SECURITY DEFINER functions —
// those authorization rules are enforced in TanStack Start server functions instead.

import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  unique,
} from "drizzle-orm/sqlite-core";

// Role values: 'student' | 'shop' | 'stand' | 'admin'
export const profiles = sqliteTable("profiles", {
  id: text("id").primaryKey(), // references auth user id
  displayName: text("display_name"),
  classTag: text("class_tag"),
  phone: text("phone"),
  shopId: text("shop_id"),
  studentId: text("student_id").unique(),
  createdAt: text("created_at").default("(datetime('now'))"),
  updatedAt: text("updated_at").default("(datetime('now'))"),
});

export const userRoles = sqliteTable(
  "user_roles",
  {
    id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
    userId: text("user_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").notNull(), // 'student' | 'shop' | 'stand' | 'admin'
  },
  (table) => ({
    userRoleUnique: unique("user_roles_user_id_role_idx").on(table.userId, table.role),
  }),
);

export const shops = sqliteTable("shops", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  halalApproved: integer("halal_approved", { mode: "boolean" }).default(false),
  contractApproved: integer("contract_approved", { mode: "boolean" }).default(false),
  active: integer("active", { mode: "boolean" }).default(true),
  cutoffMinutes: integer("cutoff_minutes").default(15),
  createdAt: text("created_at").default("(datetime('now'))"),
});

export const studentAllowlist = sqliteTable("student_allowlist", {
  studentId: text("student_id").primaryKey(),
  displayName: text("display_name"),
  classTag: text("class_tag"),
  enabled: integer("enabled", { mode: "boolean" }).default(true),
  importedAt: text("imported_at").default("(datetime('now'))"),
});

export const classGroups = sqliteTable("class_groups", {
  id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
  name: text("name").notNull().unique(),
  active: integer("active", { mode: "boolean" }).default(true),
});

export const schedules = sqliteTable(
  "schedules",
  {
    id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
    groupId: text("group_id")
      .notNull()
      .references(() => classGroups.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(), // 1-7
    startsAt: text("starts_at").notNull(), // HH:MM
    endsAt: text("ends_at").notNull(), // HH:MM
    label: text("label").notNull(),
    active: integer("active", { mode: "boolean" }).default(true),
  },
  (table) => ({
    weekdayIdx: index("schedules_weekday_idx").on(table.weekday),
  }),
);

export const menuItems = sqliteTable(
  "menu_items",
  {
    id: text("id").primaryKey(),
    shopId: text("shop_id")
      .notNull()
      .references(() => shops.id),
    name: text("name").notNull(),
    nameFr: text("name_fr").notNull(),
    nameAr: text("name_ar").notNull(),
    category: text("category").notNull(),
    price: real("price").notNull(),
    emoji: text("emoji").notNull(),
    tags: text("tags").notNull().default("[]"), // JSON array text
    hotExtra: real("hot_extra").default(2),
    heatable: integer("heatable", { mode: "boolean" }).default(false),
    active: integer("active", { mode: "boolean" }).default(true),
    halal: integer("halal", { mode: "boolean" }).default(true),
    createdAt: text("created_at").default("(datetime('now'))"),
  },
  (table) => ({
    shopIdx: index("menu_items_shop_idx").on(table.shopId),
    catIdx: index("menu_items_cat_idx").on(table.category),
  }),
);

export const inventory = sqliteTable(
  "inventory",
  {
    id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
    itemId: text("item_id")
      .notNull()
      .references(() => menuItems.id),
    breakId: text("break_id").notNull(),
    stock: integer("stock").default(50),
  },
  (table) => ({
    itemBreakUnique: unique("inventory_item_break_idx").on(table.itemId, table.breakId),
  }),
);

export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
    studentId: text("student_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    breakId: text("break_id").notNull(),
    pickupCode: text("pickup_code").notNull().unique(),
    idempotencyKey: text("idempotency_key").notNull(),
    status: text("status").notNull().default("placed"), // placed|accepted|preparing|ready|dispatched|at_stand|picked_up|cancelled|missed
    total: real("total").notNull(),
    createdAt: text("created_at").default("(datetime('now'))"),
  },
  (table) => ({
    studentBreakIdx: index("orders_student_break_idx").on(table.studentId, table.breakId, table.status),
    idempotencyUnique: unique("orders_idempotency_idx").on(table.studentId, table.idempotencyKey),
  }),
);

export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  itemId: text("item_id")
    .notNull()
    .references(() => menuItems.id),
  shopId: text("shop_id")
    .notNull()
    .references(() => shops.id),
  quantity: integer("quantity").notNull(),
  hot: integer("hot", { mode: "boolean" }).default(false),
  unitPrice: real("unit_price").notNull(),
});

export const suborders = sqliteTable("suborders", {
  id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  shopId: text("shop_id")
    .notNull()
    .references(() => shops.id),
  status: text("status").notNull().default("placed"),
});

export const pickupEvents = sqliteTable("pickup_events", {
  id: text("id").primaryKey().default("(lower(hex(randomblob(16))))"),
  orderId: text("order_id")
    .notNull()
    .unique()
    .references(() => orders.id),
  staffName: text("staff_name").notNull(),
  method: text("method").notNull(),
  pickedAt: text("picked_at").default("(datetime('now'))"),
});
