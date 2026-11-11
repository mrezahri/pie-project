// BreakBite account auth: email/password accounts with server-side sessions.
//
// Replaces the Lovable Cloud / Supabase session handling so the site is fully
// self-contained. Passwords are salted scrypt hashes; sessions are random
// tokens stored hashed in the database and carried in an httpOnly cookie.

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getDb, newId, nowIso } from "./db";

export const SESSION_COOKIE = "breakbite_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const VERIFICATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 8;

export const OFPPT_EMAIL_PATTERN = /^[^\s@]+@ofppt-edu\.ma$/i;

export type SessionUser = {
  id: string;
  email: string;
  fullName: string | null;
  emailVerifiedAt: string | null;
};

export type Session = { token: string; expiresAt: string };

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

// ---------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export function emailVerificationRequired(): boolean {
  return process.env["BREAKBITE_REQUIRE_EMAIL_VERIFICATION"] === "1";
}

export type SignUpOutcome =
  | { ok: true; user: SessionUser; session: Session | null; verificationUrl: string | null }
  | { ok: false; error: string; status: number };

export function createUser(email: string, password: string, fullName: string): SignUpOutcome {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedName = fullName.trim();
  if (!OFPPT_EMAIL_PATTERN.test(normalizedEmail)) {
    return {
      ok: false,
      error: "Use your OFPPT email address ending in @ofppt-edu.ma.",
      status: 400,
    };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      status: 400,
    };
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(normalizedEmail) as
    { id: string } | undefined;
  if (existing) {
    return { ok: false, error: "An account with this email already exists.", status: 409 };
  }

  const stamp = nowIso();
  const userId = newId();
  const requireVerification = emailVerificationRequired();
  db.prepare(
    "INSERT INTO users (id, email, password_hash, full_name, email_verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(
    userId,
    normalizedEmail,
    hashPassword(password),
    trimmedName || null,
    requireVerification ? null : stamp,
    stamp,
  );
  db.prepare(
    "INSERT INTO profiles (id, display_name, created_at, updated_at) VALUES (?, ?, ?, ?)",
  ).run(userId, trimmedName || null, stamp, stamp);

  const user: SessionUser = {
    id: userId,
    email: normalizedEmail,
    fullName: trimmedName || null,
    emailVerifiedAt: requireVerification ? null : stamp,
  };

  if (requireVerification) {
    return { ok: true, user, session: null, verificationUrl: createEmailVerification(userId) };
  }
  return { ok: true, user, session: createSession(userId), verificationUrl: null };
}

/** Issues a verification link for an unverified account (used when required). */
export function createEmailVerification(userId: string): string {
  const token = randomBytes(24).toString("hex");
  const stamp = nowIso();
  getDb()
    .prepare(
      "INSERT INTO verification_tokens (token, user_id, purpose, expires_at, created_at) VALUES (?, ?, 'email_verification', ?, ?)",
    )
    .run(token, userId, new Date(Date.now() + VERIFICATION_TTL_MS).toISOString(), stamp);
  return `/api/auth/verify?token=${token}`;
}

export function verifyEmailToken(token: string): { ok: boolean; email?: string } {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT v.user_id, u.email FROM verification_tokens v
       JOIN users u ON u.id = v.user_id
       WHERE v.token = ? AND v.purpose = 'email_verification' AND v.expires_at > ?`,
    )
    .get(token, nowIso()) as { user_id: string; email: string } | undefined;
  if (!row) return { ok: false };
  db.prepare(
    "UPDATE users SET email_verified_at = ? WHERE id = ? AND email_verified_at IS NULL",
  ).run(nowIso(), row.user_id);
  db.prepare("DELETE FROM verification_tokens WHERE token = ?").run(token);
  return { ok: true, email: row.email };
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export function createSession(userId: string): Session {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  getDb()
    .prepare(
      "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    )
    .run(sha256(token), userId, expiresAt, nowIso());
  return { token, expiresAt };
}

export function parseCookies(header: string | null): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name) cookies[name] = decodeURIComponent(value);
  }
  return cookies;
}

export function getSessionUser(request: Request): SessionUser | null {
  const token = parseCookies(request.headers.get("cookie"))[SESSION_COOKIE];
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.email_verified_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .get(sha256(token), nowIso()) as
    | { id: string; email: string; full_name: string | null; email_verified_at: string | null }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    emailVerifiedAt: row.email_verified_at,
  };
}

export function destroySession(request: Request): void {
  const token = parseCookies(request.headers.get("cookie"))[SESSION_COOKIE];
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}

export function purgeExpiredSessions(): void {
  getDb().prepare("DELETE FROM sessions WHERE expires_at <= ?").run(nowIso());
  getDb().prepare("DELETE FROM verification_tokens WHERE expires_at <= ?").run(nowIso());
}

// ---------------------------------------------------------------------------
// Cookie headers
// ---------------------------------------------------------------------------

/** True when the client reaches us over TLS (directly or behind a proxy like Cloud Run). */
export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto");
  return proto ? proto.split(",")[0]?.trim() === "https" : request.url.startsWith("https:");
}

function cookieAttributes(maxAgeSeconds: number, secure: boolean): string {
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure ? "; Secure" : ""}`;
}

export function sessionCookie(session: Session, secure: boolean): string {
  return `${SESSION_COOKIE}=${session.token}; ${cookieAttributes(Math.floor(SESSION_TTL_MS / 1000), secure)}`;
}

export function clearedSessionCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; ${cookieAttributes(0, secure)}`;
}

// ---------------------------------------------------------------------------
// Sign in
// ---------------------------------------------------------------------------

export function signIn(
  email: string,
  password: string,
):
  { ok: true; user: SessionUser; session: Session } | { ok: false; error: string; status: number } {
  const normalizedEmail = email.trim().toLowerCase();
  const row = getDb()
    .prepare(
      "SELECT id, email, password_hash, full_name, email_verified_at FROM users WHERE email = ?",
    )
    .get(normalizedEmail) as
    | {
        id: string;
        email: string;
        password_hash: string;
        full_name: string | null;
        email_verified_at: string | null;
      }
    | undefined;
  if (!row || !verifyPassword(password, row.password_hash)) {
    return { ok: false, error: "Invalid email or password.", status: 401 };
  }
  if (!row.email_verified_at) {
    return { ok: false, error: "Verify your email before signing in.", status: 403 };
  }
  const user: SessionUser = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    emailVerifiedAt: row.email_verified_at,
  };
  return { ok: true, user, session: createSession(row.id) };
}
