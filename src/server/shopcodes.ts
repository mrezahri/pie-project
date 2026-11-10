// Per-shop passwords for the "Espace boutique" panel.
//
// Shop staff no longer wait for an admin to grant them the shop role: they
// pick their shop in the app and enter that shop's password. The passwords
// live server-side only (never in the browser), in data/shop-codes.txt — one
// line per shop, e.g. "dar-msemen K7M2XQ" — auto-created on first use and
// printed to the server console. Override any of them with
// BREAKBITE_SHOP_CODES="dar-msemen=ABC123,campus-bites=XYZ789".
//
// The file is gitignored; anyone who has a shop password can see that
// shop's live queue.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { activeDbFile, getDb } from "./db";

// No easily-confused characters (0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;
const MIN_LENGTH = 4;

export function shopCodesPath(): string {
  return join(dirname(activeDbFile()), "shop-codes.txt");
}

function listShops(): Array<{ id: string; name: string }> {
  return getDb().prepare("SELECT id, name FROM shops ORDER BY name").all() as Array<{
    id: string;
    name: string;
  }>;
}

function generateCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += ALPHABET[bytes[index] % ALPHABET.length];
  }
  return code;
}

function parseEnvCodes(): Record<string, string> {
  const raw = process.env.BREAKBITE_SHOP_CODES?.trim();
  if (!raw) return {};
  const codes: Record<string, string> = {};
  for (const pair of raw.split(",")) {
    const at = pair.indexOf("=");
    if (at <= 0) continue;
    const shopId = pair.slice(0, at).trim();
    const code = pair.slice(at + 1).trim();
    if (shopId && code.length >= MIN_LENGTH) codes[shopId] = code.toUpperCase();
  }
  return codes;
}

function parseFile(file: string): Record<string, string> {
  const codes: Record<string, string> = {};
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    // Drop inline "# Shop Name" annotations before splitting.
    const trimmed = line.split("#")[0]?.trim() ?? "";
    if (!trimmed) continue;
    const [shopId, ...rest] = trimmed.split(/\s+/);
    const code = rest.join("").trim();
    if (shopId && code.length >= MIN_LENGTH) codes[shopId] = code.toUpperCase();
  }
  return codes;
}

function writeCodes(file: string, codes: Record<string, string>): void {
  mkdirSync(dirname(file), { recursive: true });
  const names = new Map(listShops().map((shop) => [shop.id, shop.name]));
  const lines = [
    "# BreakBite shop passwords",
    "# One line per shop: <shop-id> <password>",
    "# Keep this file private: a shop password shows that shop's live queue.",
    "",
    ...Object.entries(codes)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(
        ([shopId, code]) =>
          `${shopId} ${code}${names.has(shopId) ? ` # ${names.get(shopId)}` : ""}`,
      ),
    "",
  ];
  writeFileSync(file, lines.join("\n"), { mode: 0o600 });
}

/** Reads (or creates) the password for every existing shop. */
export function readOrCreateShopCodes(): Record<string, string> {
  const file = shopCodesPath();
  const shops = listShops();
  const stored = existsSync(file) ? parseFile(file) : {};
  const codes: Record<string, string> = {};
  const fresh: string[] = [];
  for (const shop of shops) {
    const existing = (stored[shop.id] ?? "").trim();
    if (existing.length >= MIN_LENGTH) {
      codes[shop.id] = existing.toUpperCase();
      continue;
    }
    codes[shop.id] = generateCode();
    fresh.push(shop.name);
  }
  Object.assign(codes, parseEnvCodes());
  if (fresh.length || !existsSync(file)) {
    writeCodes(file, codes);
    if (fresh.length) {
      console.info(`[BreakBite] Generated shop passwords for: ${fresh.join(", ")} — ${file}`);
    }
  }
  return codes;
}

/** Constant-time comparison of a submitted shop password against the real one. */
export function checkShopCode(shopId: string, input: string): boolean {
  const codes = readOrCreateShopCodes();
  const expected = (codes[shopId] ?? "").trim();
  const given = (input ?? "").trim().toUpperCase();
  if (!expected || given.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(given, "utf8"));
}
