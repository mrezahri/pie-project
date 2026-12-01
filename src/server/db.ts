// BreakBite self-contained SQLite backend.
//
// Uses Node's built-in `node:sqlite` driver (Node 22+) so the app needs no
// external database server, native modules, or cloud services. The database is
// a single file on disk (see BREAKBITE_DB_PATH) that travels with the site.

import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";

import { foodImageFor, shopImageFor } from "@/lib/breakbite-images";
import { SEED_BREAKS, SEED_MENU, SEED_SHOPS } from "./seed-data";

export type Role = "student" | "shop" | "stand" | "admin";

export const ROLES: Role[] = ["student", "shop", "stand", "admin"];

export function nowIso(): string {
  return new Date().toISOString();
}

export function newId(): string {
  return randomUUID();
}

export function dbFile(): string {
  const configured = process.env["BREAKBITE_DB_PATH"]?.trim();
  if (configured) return resolve(configured);
  return join(process.cwd(), "data", "breakbite.db");
}

// The file the singleton actually uses. Unlike dbFile(), this follows
// initDb() too, so sidecar files (admin code, shop passwords) always live
// next to the database being used — including test/temporary databases.
let activeLocation: string | undefined;

/** Path of the database currently in use (falls back to the configured default). */
export function activeDbFile(): string {
  return activeLocation ?? dbFile();
}

/**
 * Opens (and lazily creates) the BreakBite database. Bootstraps the schema and
 * the seed catalog exactly once per process; also safe to call repeatedly.
 * Exported separately so scripts and tests can point the singleton at their
 * own database file before any query runs.
 */
export function openDatabase(file: string): DatabaseSync {
  activeLocation = resolve(file);
  const directory = dirname(resolve(file));
  if (!existsSync(directory)) mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  migrate(db);
  seed(db);
  return db;
}

let singleton: DatabaseSync | undefined;

export function getDb(): DatabaseSync {
  if (!singleton) singleton = openDatabase(dbFile());
  return singleton;
}

/** Points the process-wide database at `file` (used by scripts/tests). */
export function initDb(file: string): DatabaseSync {
  singleton = openDatabase(file);
  return singleton;
}

export function tx<T>(run: () => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = run();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // connection already rolled back by the failing statement
    }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT,
  email_verified_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_tokens (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL DEFAULT 'email_verification',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT,
  class_tag TEXT,
  phone TEXT,
  shop_id TEXT,
  student_id TEXT UNIQUE,
  locale TEXT NOT NULL DEFAULT 'fr',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('student','shop','stand','admin')),
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  halal_approved INTEGER NOT NULL DEFAULT 0,
  contract_approved INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  cutoff_minutes INTEGER NOT NULL DEFAULT 15 CHECK (cutoff_minutes BETWEEN 10 AND 30),
  tagline TEXT,
  image_url TEXT,
  created_at TEXT NOT NULL
);

-- One password per shop for the "Espace boutique" panel. Managed from the
-- admin panel (change / reset); the browser only ever submits a guess.
CREATE TABLE IF NOT EXISTS shop_passwords (
  shop_id TEXT PRIMARY KEY REFERENCES shops(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_allowlist (
  student_id TEXT PRIMARY KEY,
  display_name TEXT,
  class_tag TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  imported_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS class_groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  label TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  name TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL CHECK (price BETWEEN 0 AND 20),
  emoji TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  hot_extra REAL NOT NULL DEFAULT 2 CHECK (hot_extra = 0 OR hot_extra BETWEEN 2 AND 5),
  heatable INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  halal INTEGER NOT NULL DEFAULT 1,
  image_url TEXT,
  description TEXT,
  description_fr TEXT,
  description_ar TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS menu_shop_idx ON menu_items(shop_id);
CREATE INDEX IF NOT EXISTS menu_cat_idx ON menu_items(category);

-- Persistent student favourites. Kept separate from profiles so an account
-- can save items before it is linked to a national ID.
CREATE TABLE IF NOT EXISTS favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, item_id)
);
CREATE INDEX IF NOT EXISTS favorites_user_idx ON favorites(user_id, created_at);

CREATE TABLE IF NOT EXISTS inventory (
  item_id TEXT NOT NULL REFERENCES menu_items(id),
  break_id TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 50 CHECK (stock BETWEEN 0 AND 500),
  UNIQUE (item_id, break_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  break_id TEXT NOT NULL,
  break_label TEXT,
  pickup_code TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed' CHECK (status IN ('placed','accepted','preparing','ready','dispatched','at_stand','picked_up','cancelled','missed')),
  total REAL NOT NULL CHECK (total BETWEEN 0 AND 2000),
  created_at TEXT NOT NULL,
  accepted_at TEXT,
  preparing_at TEXT,
  ready_at TEXT,
  dispatched_at TEXT,
  at_stand_at TEXT,
  picked_up_at TEXT,
  cancelled_at TEXT,
  UNIQUE (student_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS orders_student_break_idx ON orders(student_id, break_id, status);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES menu_items(id),
  shop_id TEXT NOT NULL REFERENCES shops(id),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  hot INTEGER NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL CHECK (unit_price BETWEEN 0 AND 20)
);
CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);

CREATE TABLE IF NOT EXISTS suborders (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  status TEXT NOT NULL DEFAULT 'placed' CHECK (status IN ('placed','accepted','preparing','ready','dispatched','at_stand','picked_up','cancelled')),
  UNIQUE (order_id, shop_id)
);

CREATE TABLE IF NOT EXISTS pickup_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  staff_name TEXT NOT NULL,
  method TEXT NOT NULL,
  picked_at TEXT NOT NULL
);

-- Immutable status trail used by the student tracker and the admin timeline.
CREATE TABLE IF NOT EXISTS order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS order_events_order_idx ON order_events(order_id, created_at);

-- Append-only administrative audit trail. Never stores passwords, session
-- tokens, unlock codes, or other secret material.
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at DESC);

-- Small typed key/value store for operator preferences.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

function hasColumn(db: DatabaseSync, table: string, column: string): boolean {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as Array<{
    name: string;
  }>;
  return rows.some((row) => row.name === column);
}

/**
 * Additive migration helper. SQLite supports neither `ADD COLUMN IF NOT EXISTS`
 * nor a transactional DDL rollback for every old version, so every change is
 * guarded by PRAGMA table_info. Existing rows are never rewritten or dropped.
 */
function addColumn(db: DatabaseSync, table: string, column: string, definition: string): void {
  if (!hasColumn(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function migrate(db: DatabaseSync): void {
  db.exec(SCHEMA);

  // v2 columns: photographs, descriptions, tracking timestamps, locale.
  addColumn(db, "menu_items", "image_url", "TEXT");
  addColumn(db, "menu_items", "description", "TEXT");
  addColumn(db, "menu_items", "description_fr", "TEXT");
  addColumn(db, "menu_items", "description_ar", "TEXT");
  addColumn(db, "shops", "tagline", "TEXT");
  addColumn(db, "shops", "image_url", "TEXT");
  addColumn(db, "profiles", "locale", "TEXT NOT NULL DEFAULT 'fr'");
  addColumn(db, "orders", "accepted_at", "TEXT");
  addColumn(db, "orders", "preparing_at", "TEXT");
  addColumn(db, "orders", "ready_at", "TEXT");
  addColumn(db, "orders", "dispatched_at", "TEXT");
  addColumn(db, "orders", "at_stand_at", "TEXT");
  addColumn(db, "orders", "picked_up_at", "TEXT");
  addColumn(db, "orders", "cancelled_at", "TEXT");
  addColumn(db, "orders", "break_label", "TEXT");

  // Backfill only missing presentation values. No ingredient or allergen claim
  // is invented here: category photography and neutral shop taglines only.
  const menuImages = db
    .prepare("SELECT id, category FROM menu_items WHERE image_url IS NULL OR image_url = ''")
    .all() as unknown as Array<{ id: string; category: string }>;
  const setImage = db.prepare("UPDATE menu_items SET image_url = ? WHERE id = ?");
  for (const row of menuImages) setImage.run(foodImageFor(row.category, row.id), row.id);

  const shops = db
    .prepare("SELECT id FROM shops WHERE image_url IS NULL OR image_url = ''")
    .all() as unknown as Array<{ id: string }>;
  const setShopImage = db.prepare("UPDATE shops SET image_url = ? WHERE id = ?");
  for (const shop of shops) setShopImage.run(shopImageFor(shop.id), shop.id);

  const defaultSettings: Array<[string, string]> = [
    ["campus_name", "ISTA Hay Hassani 1"],
    ["campus_city", "Casablanca"],
    ["currency", "MAD"],
    ["order_cap_mad", "20"],
  ];
  const insertSetting = db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO NOTHING",
  );
  const stamp = nowIso();
  for (const [key, value] of defaultSettings) insertSetting.run(key, value, stamp);
}

function seed(db: DatabaseSync): void {
  const shops = db.prepare("SELECT COUNT(*) AS n FROM shops").get() as { n: number };
  const groups = db.prepare("SELECT COUNT(*) AS n FROM class_groups").get() as { n: number };
  if (shops.n > 0 || groups.n > 0) return;

  const stamp = nowIso();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO class_groups (id, name, active) VALUES (?, 'All students', 1)").run(
      newId(),
    );
    const groupId = (
      db.prepare("SELECT id FROM class_groups WHERE name = 'All students'").get() as { id: string }
    ).id;

    const insertSchedule = db.prepare(
      "INSERT INTO schedules (id, group_id, weekday, starts_at, ends_at, label, active) VALUES (?, ?, ?, ?, ?, ?, 1)",
    );
    for (let weekday = 1; weekday <= 5; weekday++) {
      for (const [startsAt, endsAt, label] of SEED_BREAKS) {
        insertSchedule.run(newId(), groupId, weekday, startsAt, endsAt, label);
      }
    }

    const insertShop = db.prepare(
      `INSERT INTO shops
        (id, name, halal_approved, contract_approved, active, cutoff_minutes, tagline, image_url, created_at)
       VALUES (?, ?, 1, 1, 1, 15, ?, ?, ?)`,
    );
    for (const [id, name] of SEED_SHOPS) {
      insertShop.run(id, name, "Campus kitchen partner", shopImageFor(id), stamp);
    }

    const insertItem = db.prepare(
      `INSERT INTO menu_items
        (id, shop_id, name, name_fr, name_ar, category, price, emoji, tags, hot_extra, heatable, active, halal, image_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`,
    );
    for (const [
      id,
      shopId,
      name,
      nameFr,
      nameAr,
      category,
      price,
      emoji,
      tags,
      hotExtra,
      heatable,
    ] of SEED_MENU) {
      insertItem.run(
        id,
        shopId,
        name,
        nameFr,
        nameAr,
        category,
        price,
        emoji,
        JSON.stringify(tags),
        hotExtra,
        heatable ? 1 : 0,
        foodImageFor(category, id),
        stamp,
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore
    }
    throw error;
  }
}
