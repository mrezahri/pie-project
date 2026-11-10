// Secret admin unlock code.
//
// Lets the owner unlock the admin panel from the browser with a hidden
// shortcut (Ctrl+Shift+A) instead of running the grant-role CLI — but the
// code itself is verified server-side, so the browser never decides roles.
//
// Where the code lives:
//   1. BREAKBITE_ADMIN_CODE env var (use this for Docker/Cloud deploys), or
//   2. data/admin-code.txt next to the database — auto-created with a random
//      code on first use and printed to the server console.
//
// The file is gitignored; anyone who has it effectively owns the server.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// Any reasonably short secret works (the owner may set their own, e.g. a word).
const CODE_RE = /^.{4,64}$/s;
// No easily-confused characters (0/O, 1/I/L) for auto-generated codes.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function adminCodePath(): string {
  const dbPath =
    process.env.BREAKBITE_DB_PATH?.trim() || join(process.cwd(), "data", "breakbite.db");
  return join(dirname(resolve(dbPath)), "admin-code.txt");
}

/** Reads (or creates) the admin unlock code. */
export function readOrCreateAdminCode(): string {
  const fromEnv = process.env.BREAKBITE_ADMIN_CODE?.trim().toUpperCase();
  if (fromEnv) return fromEnv;

  const file = adminCodePath();
  if (existsSync(file)) {
    const existing = readFileSync(file, "utf8").trim().toUpperCase();
    if (CODE_RE.test(existing)) return existing;
  }
  mkdirSync(dirname(file), { recursive: true });
  const bytes = randomBytes(8);
  let raw = "";
  for (let index = 0; index < 8; index += 1) raw += ALPHABET[bytes[index] % ALPHABET.length];
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  writeFileSync(file, code, { mode: 0o600 });
  console.info(`[BreakBite] Admin unlock code: ${code} (saved to ${file})`);
  return code;
}

/** Constant-time comparison of a submitted code against the real one. */
export function checkAdminCode(input: string): boolean {
  const expected = Buffer.from(readOrCreateAdminCode(), "utf8");
  const given = Buffer.from((input ?? "").trim().toUpperCase(), "utf8");
  if (given.length !== expected.length) return false;
  return timingSafeEqual(expected, given);
}
