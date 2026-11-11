// BreakBite self-contained SQLite backend.
//
// Uses Node's built-in `node:sqlite` driver (Node 22+) so the app needs no
// external database server, native modules, or cloud services. The database is
// a single file on disk (see BREAKBITE_DB_PATH) that travels with the site.

import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { randomUUID } from "node:crypto";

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
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS menu_shop_idx ON menu_items(shop_id);
CREATE INDEX IF NOT EXISTS menu_cat_idx ON menu_items(category);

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
  pickup_code TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed' CHECK (status IN ('placed','accepted','preparing','ready','dispatched','at_stand','picked_up','cancelled','missed')),
  total REAL NOT NULL CHECK (total BETWEEN 0 AND 2000),
  created_at TEXT NOT NULL,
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
`;

function migrate(db: DatabaseSync): void {
  db.exec(SCHEMA);
}

// ---------------------------------------------------------------------------
// Seed catalog (mirrors the original Supabase seed data)
// ---------------------------------------------------------------------------

const SEED_SHOPS: Array<[string, string]> = [
  ["dar-msemen", "Dar Msemen"],
  ["campus-bites", "Campus Bites"],
  ["casa-grill", "Casa Grill"],
  ["green-fork", "Green Fork"],
  ["pause-cafe", "Pause Café"],
];

const SEED_BREAKS: Array<[string, string, string]> = [
  ["10:30", "10:45", "Morning break"],
  ["13:00", "13:30", "Lunch break"],
  ["16:00", "16:15", "Afternoon break"],
];

const SEED_MENU: Array<
  [string, string, string, string, string, string, number, string, string[], number, boolean]
> = [
  [
    "msemen-01",
    "dar-msemen",
    "Plain msemen",
    "Msemen nature",
    "مسمن عادي",
    "Morning",
    3,
    "🫓",
    ["vegetarian", "gluten"],
    2,
    true,
  ],
  [
    "msemen-02",
    "dar-msemen",
    "Stuffed msemen",
    "Msemen farci",
    "مسمن محشي",
    "Morning",
    7,
    "🥙",
    ["hot", "gluten"],
    2,
    true,
  ],
  [
    "baghrir-01",
    "dar-msemen",
    "Baghrir & honey",
    "Baghrir au miel",
    "بغرير بالعسل",
    "Morning",
    6,
    "🥞",
    ["vegetarian", "gluten"],
    2,
    true,
  ],
  [
    "harcha-01",
    "dar-msemen",
    "Harcha",
    "Harcha",
    "حرشة",
    "Morning",
    5,
    "🫓",
    ["vegetarian", "gluten"],
    2,
    true,
  ],
  [
    "croissant-01",
    "pause-cafe",
    "Croissant",
    "Croissant",
    "كرواصة",
    "Morning",
    5,
    "🥐",
    ["vegetarian", "gluten"],
    0,
    false,
  ],
  [
    "pain-choc-01",
    "pause-cafe",
    "Pain au chocolat",
    "Pain au chocolat",
    "كرواصة بالشوكولاتة",
    "Morning",
    5,
    "🍫",
    ["vegetarian", "gluten"],
    0,
    false,
  ],
  [
    "tuna-01",
    "campus-bites",
    "Tuna sandwich",
    "Sandwich au thon",
    "ساندويتش بالتونة",
    "Sandwich",
    12,
    "🥪",
    ["cold", "gluten"],
    0,
    false,
  ],
  [
    "chicken-mayo-01",
    "campus-bites",
    "Chicken mayo",
    "Poulet-mayo",
    "دجاج بالمايونيز",
    "Sandwich",
    14,
    "🥪",
    ["cold", "gluten"],
    0,
    false,
  ],
  [
    "kefta-01",
    "casa-grill",
    "Kefta sandwich",
    "Sandwich kefta",
    "ساندويتش كفتة",
    "Sandwich",
    15,
    "🥙",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "turkey-cheese-01",
    "campus-bites",
    "Turkey & cheese",
    "Dinde-fromage",
    "ديك رومي وجبن",
    "Sandwich",
    14,
    "🥪",
    ["cold", "gluten"],
    0,
    false,
  ],
  [
    "egg-olives-01",
    "green-fork",
    "Egg & olives",
    "Œuf & olives",
    "بيض وزيتون",
    "Sandwich",
    10,
    "🥪",
    ["vegetarian", "cold", "gluten"],
    0,
    false,
  ],
  [
    "sardine-01",
    "campus-bites",
    "Sardine sandwich",
    "Sandwich sardines",
    "ساندويتش سردين",
    "Sandwich",
    12,
    "🐟",
    ["cold", "gluten"],
    0,
    false,
  ],
  [
    "falafel-01",
    "green-fork",
    "Falafel veggie",
    "Falafel veggie",
    "فلافل نباتي",
    "Sandwich",
    12,
    "🧆",
    ["vegetarian", "cold", "gluten"],
    0,
    false,
  ],
  [
    "hot-kefta-01",
    "casa-grill",
    "Hot kefta sandwich",
    "Sandwich kefta chaud",
    "ساندويتش كفتة ساخن",
    "Hot",
    18,
    "🥙",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "shawarma-01",
    "casa-grill",
    "Chicken shawarma",
    "Shawarma poulet",
    "شاورما الدجاج",
    "Hot",
    18,
    "🌯",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "panini-01",
    "casa-grill",
    "Chicken-cheese panini",
    "Panini poulet-fromage",
    "بانيني دجاج وجبن",
    "Hot",
    17,
    "🥪",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "bechkito-01",
    "casa-grill",
    "Bechkito",
    "Bechkito",
    "بشكيتو",
    "Hot",
    10,
    "🍗",
    ["hot"],
    2,
    true,
  ],
  [
    "hotdog-01",
    "casa-grill",
    "Halal hot dog",
    "Hot dog halal",
    "هوت دوغ حلال",
    "Hot",
    12,
    "🌭",
    ["hot", "gluten"],
    2,
    true,
  ],
  [
    "tacos-01",
    "casa-grill",
    "Small chicken tacos",
    "Petit tacos poulet",
    "طاكوس دجاج صغير",
    "Hot",
    20,
    "🌮",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "burger-01",
    "casa-grill",
    "Classic burger",
    "Burger classique",
    "برغر كلاسيكي",
    "Hot",
    20,
    "🍔",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "fries-01",
    "casa-grill",
    "Fries",
    "Frites",
    "بطاطس مقلية",
    "Hot",
    8,
    "🍟",
    ["vegetarian", "hot"],
    2,
    true,
  ],
  [
    "nuggets-01",
    "casa-grill",
    "Nuggets · 6 pcs",
    "Nuggets · 6 pièces",
    "ناجتس · ٦ قطع",
    "Hot",
    15,
    "🍗",
    ["hot", "gluten"],
    3,
    true,
  ],
  [
    "pizza-01",
    "casa-grill",
    "Pizza slice",
    "Part de pizza",
    "قطعة بيتزا",
    "Hot",
    8,
    "🍕",
    ["hot", "gluten"],
    2,
    true,
  ],
  [
    "pasta-01",
    "green-fork",
    "Pasta cup",
    "Pâtes en cup",
    "كوب مكرونة",
    "Hot",
    15,
    "🍝",
    ["hot", "gluten"],
    2,
    true,
  ],
  [
    "rice-box-01",
    "green-fork",
    "Chicken rice box",
    "Riz au poulet",
    "علبة أرز بالدجاج",
    "Hot",
    20,
    "🍱",
    ["hot"],
    3,
    true,
  ],
  ["harira-01", "dar-msemen", "Harira", "Harira", "حريرة", "Soup", 6, "🍲", ["hot"], 2, true],
  [
    "lentil-01",
    "green-fork",
    "Lentil soup",
    "Soupe de lentilles",
    "شوربة العدس",
    "Soup",
    6,
    "🥣",
    ["vegetarian", "hot"],
    2,
    true,
  ],
  [
    "moroccan-salad-01",
    "green-fork",
    "Moroccan salad",
    "Salade marocaine",
    "سلطة مغربية",
    "Salad",
    8,
    "🥗",
    ["vegetarian", "cold"],
    0,
    false,
  ],
  [
    "tuna-salad-01",
    "green-fork",
    "Tuna salad",
    "Salade au thon",
    "سلطة التونة",
    "Salad",
    14,
    "🥗",
    ["cold"],
    0,
    false,
  ],
  [
    "pasta-salad-01",
    "green-fork",
    "Pasta salad",
    "Salade de pâtes",
    "سلطة المعكرونة",
    "Salad",
    12,
    "🥗",
    ["vegetarian", "cold", "gluten"],
    0,
    false,
  ],
  [
    "fruit-salad-01",
    "green-fork",
    "Fruit salad",
    "Salade de fruits",
    "سلطة فواكه",
    "Salad",
    10,
    "🍇",
    ["vegetarian", "cold"],
    0,
    false,
  ],
  [
    "cake-01",
    "pause-cafe",
    "Cake slice",
    "Part de gâteau",
    "قطعة كيك",
    "Sweet",
    6,
    "🍰",
    ["vegetarian", "gluten"],
    0,
    false,
  ],
  [
    "donut-01",
    "pause-cafe",
    "Donut",
    "Donut",
    "دونات",
    "Sweet",
    5,
    "🍩",
    ["vegetarian", "gluten"],
    0,
    false,
  ],
  [
    "cookies-01",
    "pause-cafe",
    "Cookies",
    "Cookies",
    "بسكويت",
    "Sweet",
    3,
    "🍪",
    ["vegetarian", "gluten", "nuts"],
    0,
    false,
  ],
  [
    "yogurt-01",
    "pause-cafe",
    "Yogurt",
    "Yaourt",
    "زبادي",
    "Sweet",
    4,
    "🥛",
    ["vegetarian", "cold"],
    0,
    false,
  ],
  [
    "fruit-01",
    "green-fork",
    "Seasonal fruit",
    "Fruit de saison",
    "فاكهة موسمية",
    "Sweet",
    3,
    "🍊",
    ["vegetarian", "cold"],
    0,
    false,
  ],
  ["water-01", "pause-cafe", "Water", "Eau", "ماء", "Drink", 3, "💧", ["cold"], 0, false],
  ["soda-01", "pause-cafe", "Soda", "Soda", "مشروب غازي", "Drink", 6, "🥤", ["cold"], 0, false],
  [
    "orange-juice-01",
    "pause-cafe",
    "Fresh orange juice",
    "Jus d'orange frais",
    "عصير برتقال طازج",
    "Drink",
    10,
    "🍊",
    ["cold"],
    0,
    false,
  ],
  [
    "avocado-01",
    "pause-cafe",
    "Avocado smoothie",
    "Smoothie avocat",
    "سموثي أفوكادو",
    "Drink",
    15,
    "🥑",
    ["cold"],
    0,
    false,
  ],
  [
    "milk-01",
    "pause-cafe",
    "Milk",
    "Lait",
    "حليب",
    "Sweet",
    5,
    "🥛",
    ["vegetarian", "cold"],
    0,
    false,
  ],
  [
    "mint-tea-01",
    "pause-cafe",
    "Mint tea",
    "Thé à la menthe",
    "شاي بالنعناع",
    "Drink",
    5,
    "🍵",
    ["hot"],
    2,
    true,
  ],
  ["coffee-01", "pause-cafe", "Coffee", "Café", "قهوة", "Drink", 7, "☕", ["hot"], 2, true],
  [
    "cafe-lait-01",
    "pause-cafe",
    "Café au lait",
    "Café au lait",
    "قهوة بالحليب",
    "Drink",
    8,
    "☕",
    ["hot"],
    2,
    true,
  ],
];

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
      "INSERT INTO shops (id, name, halal_approved, contract_approved, active, cutoff_minutes, created_at) VALUES (?, ?, 1, 1, 1, 15, ?)",
    );
    for (const [id, name] of SEED_SHOPS) insertShop.run(id, name, stamp);

    const insertItem = db.prepare(
      `INSERT INTO menu_items
        (id, shop_id, name, name_fr, name_ar, category, price, emoji, tags, hot_extra, heatable, active, halal, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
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
