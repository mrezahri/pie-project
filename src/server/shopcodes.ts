// Per-shop passwords for the "Espace boutique" panel.
//
// Shop staff open the panel by choosing their shop and entering that shop's
// password. Passwords live in the SQLite database (table shop_passwords), so
// the admin panel can reset or change them. Every shop starts with the same
// default password — override it with BREAKBITE_SHOP_DEFAULT_CODE.
//
// A human-readable mirror is written to data/shop-codes.txt (gitignored) so
// the owner can read the current passwords from disk; the database stays the
// source of truth.

import { timingSafeEqual } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { activeDbFile, getDb, nowIso } from "./db";

const MIN_LENGTH = 4;
const MAX_LENGTH = 64;

/** Password every shop gets until the admin changes it. */
export function defaultShopCode(): string {
  return (process.env["BREAKBITE_SHOP_DEFAULT_CODE"]?.trim() || "mrezahri").toUpperCase();
}

export function shopCodesPath(): string {
  return join(dirname(activeDbFile()), "shop-codes.txt");
}

/**
 * Makes sure every shop has a password row, then rewrites the readable
 * mirror file. Safe to call often; does nothing when everything exists.
 */
export function ensureShopCodes(): void {
  const db = getDb();
  const missing = db
    .prepare("SELECT id FROM shops WHERE id NOT IN (SELECT shop_id FROM shop_passwords)")
    .all() as Array<{ id: string }>;
  if (missing.length) {
    const insert = db.prepare(
      "INSERT OR IGNORE INTO shop_passwords (shop_id, code, updated_at) VALUES (?, ?, ?)",
    );
    const stamp = nowIso();
    for (const shop of missing) insert.run(shop.id, defaultShopCode(), stamp);
  }
  writeMirror();
}

/** Rewrites data/shop-codes.txt from the database (owner convenience). */
export function writeMirror(): void {
  const rows = getDb()
    .prepare(
      `SELECT s.id, s.name, s.active, p.code
         FROM shops s LEFT JOIN shop_passwords p ON p.shop_id = s.id
        ORDER BY s.name`,
    )
    .all() as Array<{ id: string; name: string; active: number; code: string | null }>;
  const lines = [
    "# BreakBite shop passwords — written from the database.",
    "# The admin panel is the source of truth; edit passwords there.",
    "",
    ...rows.map(
      (shop) =>
        `${shop.id} ${shop.code ?? defaultShopCode()} # ${shop.name}${shop.active ? "" : " (removed)"}`,
    ),
    "",
  ];
  const file = shopCodesPath();
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, lines.join("\n"), { mode: 0o600 });
  } catch {
    // A read-only data directory should never break a login.
  }
}

/** Constant-time comparison of a submitted shop password against the real one. */
export function checkShopCode(shopId: string, input: string): boolean {
  ensureShopCodes();
  const row = getDb().prepare("SELECT code FROM shop_passwords WHERE shop_id = ?").get(shopId) as
    { code: string } | undefined;
  const expected = (row?.code ?? "").trim().toUpperCase();
  const given = (input ?? "").trim().toUpperCase();
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(given, "utf8"));
}

function validateCode(code: string): string {
  const value = (code ?? "").trim().toUpperCase();
  if (value.length < MIN_LENGTH || value.length > MAX_LENGTH) {
    throw new Error(`Shop passwords must be ${MIN_LENGTH}–${MAX_LENGTH} characters`);
  }
  return value;
}

/** Sets a shop's password (admin action). */
export function setShopCode(shopId: string, code: string): void {
  const value = validateCode(code);
  ensureShopCodes();
  const db = getDb();
  db.prepare(
    `INSERT INTO shop_passwords (shop_id, code, updated_at) VALUES (?, ?, ?)
     ON CONFLICT (shop_id) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at`,
  ).run(shopId, value, nowIso());
  writeMirror();
}

/** Restores a shop's password to the shared default (admin action). */
export function resetShopCode(shopId: string): void {
  setShopCode(shopId, defaultShopCode());
}

/** Current password for a shop (used by admin tooling/tests, never the browser). */
export function getShopCode(shopId: string): string | null {
  ensureShopCodes();
  const row = getDb().prepare("SELECT code FROM shop_passwords WHERE shop_id = ?").get(shopId) as
    { code: string } | undefined;
  return row?.code ?? null;
}
