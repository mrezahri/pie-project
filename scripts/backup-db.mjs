#!/usr/bin/env node
// BreakBite database backup & restore.
//
// The whole backend is one SQLite file, so a backup is a single file copy —
// but copying a live database with `cp` can capture a half-written page.
// This uses SQLite's own `VACUUM INTO`, which writes a consistent, fully
// checkpointed copy even while the app is running.
//
//   node scripts/backup-db.mjs backup  [dest]   # default: backups/breakbite-<date>.db
//   node scripts/backup-db.mjs restore <source> # replaces the live database
//   node scripts/backup-db.mjs info             # show the database path & size
//
// The database path comes from BREAKBITE_DB_PATH (default data/breakbite.db),
// the same variable the server reads.

import { DatabaseSync } from "node:sqlite";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const dbFile = resolve(
  process.env.BREAKBITE_DB_PATH?.trim() || join(process.cwd(), "data", "breakbite.db"),
);

function human(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** SQL string literal: double any single quotes in the path. */
function sqlString(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

function defaultBackupPath() {
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
  return join(process.cwd(), "backups", `breakbite-${stamp}.db`);
}

function backup(dest) {
  if (!existsSync(dbFile)) {
    console.error(`No database at ${dbFile}. Start the app once (pnpm dev) to create it.`);
    process.exit(1);
  }
  const target = resolve(dest ?? defaultBackupPath());
  if (target === dbFile) {
    console.error("Refusing to back up the database onto itself.");
    process.exit(1);
  }
  mkdirSync(dirname(target), { recursive: true });

  const db = new DatabaseSync(dbFile);
  try {
    db.exec(`VACUUM INTO ${sqlString(target)}`);
  } finally {
    db.close();
  }

  // Prove the copy is a readable database before reporting success.
  const check = new DatabaseSync(target, { readOnly: true });
  const users = check.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  check.close();

  console.log(`Backup written: ${target}`);
  console.log(`  size:  ${human(statSync(target).size)}`);
  console.log(`  users: ${users}`);
}

function restore(source) {
  if (!source) {
    console.error("Usage: node scripts/backup-db.mjs restore <backup-file>");
    process.exit(1);
  }
  const from = resolve(source);
  if (!existsSync(from)) {
    console.error(`Backup not found: ${from}`);
    process.exit(1);
  }
  const check = new DatabaseSync(from, { readOnly: true });
  check.prepare("SELECT COUNT(*) AS n FROM users").get();
  check.close();

  if (existsSync(dbFile)) {
    // Keep the current database around in case the restore was a mistake.
    const safety = `${dbFile}.before-restore`;
    copyFileSync(dbFile, safety);
    console.log(`Current database saved to ${safety}`);
  }
  mkdirSync(dirname(dbFile), { recursive: true });
  copyFileSync(from, dbFile);
  // Stale WAL/SHM from the replaced database would corrupt the new one.
  for (const suffix of ["-wal", "-shm"]) {
    const stale = `${dbFile}${suffix}`;
    if (existsSync(stale)) copyFileSync(stale, `${stale}.stale`);
  }
  console.log(`Restored ${from} -> ${dbFile}`);
  console.log("If the server is running, restart it so it reopens the database.");
}

function info() {
  if (!existsSync(dbFile)) {
    console.error(`No database at ${dbFile}. Start the app once (pnpm dev) to create it.`);
    process.exit(1);
  }
  const db = new DatabaseSync(dbFile, { readOnly: true });
  const counts = {};
  for (const table of ["users", "orders", "shops", "menu_items"]) {
    try {
      counts[table] = db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
    } catch {
      counts[table] = "—";
    }
  }
  db.close();
  console.log(`Database: ${dbFile}`);
  console.log(`  size:  ${human(statSync(dbFile).size)}`);
  for (const [table, n] of Object.entries(counts)) {
    console.log(`  ${table}: ${n}`);
  }
}

const [command, arg] = process.argv.slice(2);
switch (command) {
  case "backup":
    backup(arg);
    break;
  case "restore":
    restore(arg);
    break;
  case "info":
    info();
    break;
  default:
    console.error("Usage: node scripts/backup-db.mjs <backup|restore|info> [path]");
    process.exit(1);
}
