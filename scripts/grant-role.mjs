#!/usr/bin/env node
// BreakBite trusted role management.
//
// Privileged roles (shop / stand) are never granted from the browser.
// NOTE: admin is deliberately not grantable here — the admin role can only
// be obtained through the secret unlock code (type "admin" in the app).
// After someone signs up in the app, run this script on the server (your PC)
// to grant or revoke their role:
//
//   node scripts/grant-role.mjs <email> shop dar-msemen
//   node scripts/grant-role.mjs <email> stand
//
// The database file is resolved from BREAKBITE_DB_PATH (default data/breakbite.db).

import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const ROLES = ["student", "shop", "stand"];

function usage(code = 1) {
  console.error("Usage: node scripts/grant-role.mjs <email> <role> [shopId]");
  console.error(`Roles: ${ROLES.join(", ")}`);
  process.exit(code);
}

const [email, role, shopId] = process.argv.slice(2);
if (!email || !role) usage();
if (!ROLES.includes(role)) {
  console.error(`Unknown role "${role}". Valid roles: ${ROLES.join(", ")}`);
  usage();
}

const dbFile = resolve(
  process.env.BREAKBITE_DB_PATH?.trim() || join(process.cwd(), "data", "breakbite.db"),
);
if (!existsSync(dbFile)) {
  console.error(`Database not found at ${dbFile}. Start the app once (pnpm dev) so it is created.`);
  process.exit(1);
}
const directory = dirname(dbFile);
if (!existsSync(directory)) mkdirSync(directory, { recursive: true });
const db = new DatabaseSync(dbFile);
db.exec("PRAGMA foreign_keys = ON");

const normalizedEmail = email.trim().toLowerCase();
const user = db
  .prepare("SELECT id, email_verified_at FROM users WHERE email = ?")
  .get(normalizedEmail);
if (!user) {
  console.error(`No account exists for ${normalizedEmail}. Ask them to sign up in the app first.`);
  process.exit(1);
}
if (!user.email_verified_at) {
  console.error("That account has not verified its email yet.");
  process.exit(1);
}

if (role === "shop") {
  if (!shopId) {
    console.error("Shop staff need a shop id. Available shops:");
    for (const shop of db.prepare("SELECT id, name FROM shops ORDER BY name").all()) {
      console.error(`  ${shop.id}  (${shop.name})`);
    }
    process.exit(1);
  }
  const shop = db.prepare("SELECT id FROM shops WHERE id = ?").get(shopId);
  if (!shop) {
    console.error(`No shop with id "${shopId}".`);
    process.exit(1);
  }
} else if (shopId) {
  console.error("Only shop accounts can be linked to a shop.");
  process.exit(1);
}

db.exec("BEGIN IMMEDIATE");
try {
  db.prepare(
    "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?) ON CONFLICT (user_id, role) DO NOTHING",
  ).run(randomUUID(), user.id, role);
  if (role === "shop") {
    db.prepare("UPDATE profiles SET shop_id = ?, updated_at = ? WHERE id = ?").run(
      shopId,
      new Date().toISOString(),
      user.id,
    );
  }
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}

const roles = db
  .prepare("SELECT role FROM user_roles WHERE user_id = ? ORDER BY role")
  .all(user.id)
  .map((row) => row.role)
  .join(", ");
console.log(`OK — ${normalizedEmail} now has roles: ${roles}`);
if (role === "shop") console.log(`Linked to shop: ${shopId}`);
