import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { initDb, newId, nowIso } from "@/server/db";
import { createUser, hashPassword, signIn, verifyPassword } from "@/server/auth";
import { listUpcomingBreaks } from "@/server/breaks";
import {
  assignStaff,
  cancelOrder,
  claimStudent,
  confirmPickup,
  createOrder,
  createShop,
  getAccountData,
  getMenuData,
  getPickupQueue,
  getShopQueueData,
  markOrderAtStand,
  resetShopPassword,
  setShopActive,
  setShopPassword,
  unlockAdminWithCode,
  unlockShopWithCode,
  updateShopOrder,
} from "@/server/ops";

const dbFile = join(tmpdir(), `breakbite-backend-test-${randomUUID()}.db`);

beforeAll(() => {
  initDb(dbFile);
  // A schedule window far enough in the future to clear every shop cutoff.
  const db = initDb(dbFile);
  const group = db.prepare("SELECT id FROM class_groups WHERE name = 'All students'").get() as {
    id: string;
  };
  const insert = db.prepare(
    "INSERT INTO schedules (id, group_id, weekday, starts_at, ends_at, label, active) VALUES (?, ?, ?, '23:30', '23:45', 'Test window', 1)",
  );
  for (let weekday = 1; weekday <= 7; weekday++) insert.run(newId(), group.id, weekday);
});

afterAll(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      rmSync(dbFile + suffix, { force: true });
    } catch {
      // ignore
    }
  }
});

function testBreak() {
  const horizon = Date.now() + 12 * 60 * 60 * 1000;
  return listUpcomingBreaks().find(
    (entry) => entry.label === "Test window" && Date.parse(entry.starts_at) > horizon,
  );
}

function makeStudent(email: string, classTag: string) {
  const created = createUser(email, "password-12345", `Student ${email}`);
  if (!created.ok) throw new Error(created.error);
  const db = initDb(dbFile);
  const stamp = nowIso();
  const studentId = `AP${randomUUID().slice(0, 6)}`;
  db.prepare(
    "INSERT INTO student_allowlist (student_id, display_name, class_tag, enabled, imported_at) VALUES (?, ?, ?, 1, ?)",
  ).run(studentId, `Student ${email}`, classTag, stamp);
  db.prepare("UPDATE profiles SET class_tag = ? WHERE id = ?").run(classTag, created.user.id);
  claimStudent(created.user.id, {
    studentId,
    displayName: `Student ${email}`,
    classTag,
    phone: "",
  });
  return created.user;
}

describe("BreakBite auth backend", () => {
  it("hashes and verifies passwords with per-account salts", () => {
    const stored = hashPassword("correct horse battery");
    expect(stored).not.toContain("correct horse battery");
    expect(verifyPassword("correct horse battery", stored)).toBe(true);
    expect(verifyPassword("wrong password", stored)).toBe(false);
    expect(stored).not.toBe(hashPassword("correct horse battery"));
  });

  it("only accepts OFPPT emails and signs accounts in", () => {
    const bad = createUser("someone@gmail.com", "password-12345", "Nope");
    expect(bad.ok).toBe(false);

    const short = createUser("ok@ofppt-edu.ma", "short", "Nope");
    expect(short.ok).toBe(false);

    const created = createUser("auth-check@ofppt-edu.ma", "password-12345", "Auth Check");
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const duplicate = createUser("auth-check@ofppt-edu.ma", "password-12345", "Auth Check");
    expect(duplicate.ok).toBe(false);

    const signedIn = signIn("AUTH-CHECK@ofppt-edu.ma", "password-12345");
    expect(signedIn.ok).toBe(true);
    const wrongPassword = signIn("auth-check@ofppt-edu.ma", "nope-nope-nope");
    expect(wrongPassword.ok).toBe(false);
  });

  it("exposes the seeded menu catalog", () => {
    const menu = getMenuData();
    expect(menu.items.length).toBeGreaterThan(30);
    expect(menu.shops.map((shop) => shop.id)).toContain("dar-msemen");
    expect(menu.breaks.length).toBeGreaterThan(0);
  });

  it("unlocks admin with the secret code and rejects wrong codes", () => {
    process.env["BREAKBITE_ADMIN_CODE"] = "TEST-CODE";
    const created = createUser("admin-unlock@ofppt-edu.ma", "password-12345", "Admin Unlock");
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error(created.error);
    const userId = created.user.id;

    expect(() => unlockAdminWithCode(userId, "WRONG-CODE")).toThrow();
    const accountBefore = getAccountData(userId);
    expect(accountBefore.roles).not.toContain("admin");

    unlockAdminWithCode(userId, "test-code"); // case-insensitive
    const accountAfter = getAccountData(userId);
    expect(accountAfter.roles).toContain("admin");

    delete process.env["BREAKBITE_ADMIN_CODE"];
  });

  it("unlocks a shop panel with that shop's password", () => {
    const created = createUser("shop-unlock@ofppt-edu.ma", "password-12345", "Shop Unlock");
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error(created.error);
    const userId = created.user.id;

    expect(() => unlockShopWithCode(userId, { shopId: "dar-msemen", code: "WRONG" })).toThrowError(
      "Wrong shop password",
    );
    expect(() =>
      unlockShopWithCode(userId, { shopId: "missing-shop", code: "mrezahri" }),
    ).toThrowError("Shop not found");
    expect(getAccountData(userId).roles).not.toContain("shop");

    // Every shop starts with the shared default password (case-insensitive).
    unlockShopWithCode(userId, { shopId: "dar-msemen", code: "MREZAHRI" });
    const account = getAccountData(userId);
    expect(account.roles).toContain("shop");
    expect(account.profile?.shop_id).toBe("dar-msemen");
    // The linked shop sees its own queue and nothing else.
    expect(getShopQueueData(userId).selectedShop?.id).toBe("dar-msemen");
  });

  it("lets admins add shops and change, reset and remove passwords", () => {
    const admin = makeStudent("shop-admin@ofppt-edu.ma", "TDI-2026");
    const db = initDb(dbFile);
    db.prepare("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'admin')").run(
      newId(),
      admin.id,
    );

    const { id } = createShop(admin.id, { name: "Snack Test" });
    expect(getMenuData().shops.map((shop) => shop.id)).toContain(id);

    // The new shop starts with the shared default password.
    const staff = makeStudent("snack-staff@ofppt-edu.ma", "TDI-2026");
    unlockShopWithCode(staff.id, { shopId: id, code: "mrezahri" });
    expect(getShopQueueData(staff.id).selectedShop?.id).toBe(id);

    // A changed password replaces the default for that shop only.
    setShopPassword(admin.id, { shopId: id, password: "snack-pass" });
    const other = makeStudent("snack-other@ofppt-edu.ma", "TDI-2026");
    expect(() => unlockShopWithCode(other.id, { shopId: id, code: "mrezahri" })).toThrowError(
      "Wrong shop password",
    );
    unlockShopWithCode(other.id, { shopId: id, code: "snack-pass" });
    // Other shops keep the default untouched.
    unlockShopWithCode(other.id, { shopId: "casa-grill", code: "mrezahri" });

    // Reset restores the default.
    resetShopPassword(admin.id, { shopId: id });
    const third = makeStudent("snack-third@ofppt-edu.ma", "TDI-2026");
    unlockShopWithCode(third.id, { shopId: id, code: "mrezahri" });

    // Removing a shop hides it from the menu and blocks password entry.
    setShopActive(admin.id, { shopId: id, active: false });
    expect(getMenuData().shops.map((shop) => shop.id)).not.toContain(id);
    expect(() => unlockShopWithCode(third.id, { shopId: id, code: "mrezahri" })).toThrowError(
      "This shop is not available",
    );

    // Only admins can manage shops.
    expect(() => createShop(third.id, { name: "Nope" })).toThrowError("Admin access required");
    expect(() => setShopActive(third.id, { shopId: id, active: true })).toThrowError(
      "Admin access required",
    );
    expect(() => setShopPassword(third.id, { shopId: id, password: "nope-nope" })).toThrowError(
      "Admin access required",
    );
  });
});

describe("BreakBite ordering backend", () => {
  it("places an order, reserves stock, and stays idempotent", () => {
    const student = makeStudent("order-one@ofppt-edu.ma", "TDI-2026");
    const breakRow = testBreak();
    if (!breakRow) throw new Error("no future test break");
    const account = getAccountData(student.id);
    expect(account.roles).toContain("student");

    const key = randomUUID();
    const receipt = createOrder(
      student.id,
      breakRow.id,
      [
        { item_id: "msemen-01", quantity: 2, hot: true },
        { item_id: "tuna-01", quantity: 1, hot: false },
      ],
      key,
    );
    expect(receipt.status).toBe("placed");
    expect(receipt.pickup_code).toMatch(/^[0-9]{6}$/);
    // msemen-01 is 3 MAD + 2 heated extra = 5 x 2 = 10; tuna-01 is 12 → 22 total.
    expect(receipt.total).toBe(22);

    const db = initDb(dbFile);
    const suborders = db
      .prepare("SELECT shop_id, status FROM suborders WHERE order_id = ? ORDER BY shop_id")
      .all(receipt.id) as Array<{ shop_id: string; status: string }>;
    expect(suborders.map((row) => row.shop_id)).toEqual(["campus-bites", "dar-msemen"]);
    expect(suborders.every((row) => row.status === "placed")).toBe(true);

    const stock = db
      .prepare("SELECT stock FROM inventory WHERE item_id = 'msemen-01' AND break_id = ?")
      .get(breakRow.id) as { stock: number };
    expect(stock.stock).toBe(48);

    const repeat = createOrder(
      student.id,
      breakRow.id,
      [{ item_id: "msemen-01", quantity: 2, hot: true }],
      key,
    );
    expect(repeat.id).toBe(receipt.id);
  });

  it("enforces the two-active-orders limit per break", () => {
    const student = makeStudent("order-limit@ofppt-edu.ma", "TDI-2026");
    const breakRow = testBreak();
    if (!breakRow) throw new Error("no future test break");
    createOrder(
      student.id,
      breakRow.id,
      [{ item_id: "water-01", quantity: 1, hot: false }],
      randomUUID(),
    );
    createOrder(
      student.id,
      breakRow.id,
      [{ item_id: "soda-01", quantity: 1, hot: false }],
      randomUUID(),
    );
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "water-01", quantity: 1, hot: false }],
        randomUUID(),
      ),
    ).toThrowError("Maximum two active orders per break");
  });

  it("rejects invalid lines and enforces the 20 MAD hot cap", () => {
    const student = makeStudent("order-invalid@ofppt-edu.ma", "TDI-2026");
    const breakRow = testBreak();
    if (!breakRow) throw new Error("no future test break");

    expect(() => createOrder(student.id, breakRow.id, [], randomUUID())).toThrowError(
      "Your bag is empty",
    );
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "water-01", quantity: 11, hot: false }],
        randomUUID(),
      ),
    ).toThrowError(/valid ID/);
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "does-not-exist", quantity: 1, hot: false }],
        randomUUID(),
      ),
    ).toThrowError("Menu item unavailable");
    // tacos-01 is 20 MAD with a 3 MAD hot extra → over the cap.
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "tacos-01", quantity: 1, hot: true }],
        randomUUID(),
      ),
    ).toThrowError("Maximum item price is 20 MAD");
    // Cookies are not heatable.
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "cookies-01", quantity: 1, hot: true }],
        randomUUID(),
      ),
    ).toThrowError("Hot option unavailable");
  });

  it("refuses orders when stock runs out and restocks on cancellation", () => {
    const student = makeStudent("order-stock@ofppt-edu.ma", "TDI-2026");
    const breakRow = testBreak();
    if (!breakRow) throw new Error("no future test break");
    const db = initDb(dbFile);
    db.prepare(
      "INSERT INTO inventory (item_id, break_id, stock) VALUES ('fruit-01', ?, 1) ON CONFLICT (item_id, break_id) DO UPDATE SET stock = 1",
    ).run(breakRow.id);

    const receipt = createOrder(
      student.id,
      breakRow.id,
      [{ item_id: "fruit-01", quantity: 1, hot: false }],
      randomUUID(),
    );
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "fruit-01", quantity: 1, hot: false }],
        randomUUID(),
      ),
    ).toThrowError("Not enough stock");

    cancelOrder(student.id, receipt.id);
    const stock = db
      .prepare("SELECT stock FROM inventory WHERE item_id = 'fruit-01' AND break_id = ?")
      .get(breakRow.id) as { stock: number };
    expect(stock.stock).toBe(1);
    const order = db.prepare("SELECT status FROM orders WHERE id = ?").get(receipt.id) as {
      status: string;
    };
    expect(order.status).toBe("cancelled");
  });

  it("requires the allowlist class to match the profile", () => {
    const student = makeStudent("class-mismatch@ofppt-edu.ma", "TDI-2026");
    const db = initDb(dbFile);
    db.prepare("UPDATE profiles SET class_tag = 'OTHER' WHERE id = ?").run(student.id);
    const breakRow = testBreak();
    if (!breakRow) throw new Error("no future test break");
    expect(() =>
      createOrder(
        student.id,
        breakRow.id,
        [{ item_id: "water-01", quantity: 1, hot: false }],
        randomUUID(),
      ),
    ).toThrowError("Student class does not match the active list");
  });
});

describe("BreakBite shop and stand backend", () => {
  it("runs the full order journey through shop, stand, and pickup", () => {
    const admin = makeStudent("journey-admin@ofppt-edu.ma", "TDI-2026");
    const db = initDb(dbFile);
    db.prepare("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'admin')").run(
      newId(),
      admin.id,
    );

    const shopOwner = makeStudent("journey-shop@ofppt-edu.ma", "TDI-2026");
    assignStaff(admin.id, { targetUserId: shopOwner.id, role: "shop", shopId: "dar-msemen" });

    const standStaff = makeStudent("journey-stand@ofppt-edu.ma", "TDI-2026");
    assignStaff(admin.id, { targetUserId: standStaff.id, role: "stand" });

    const student = makeStudent("journey-student@ofppt-edu.ma", "TDI-2026");
    const breakRow = testBreak();
    if (!breakRow) throw new Error("no future test break");
    const receipt = createOrder(
      student.id,
      breakRow.id,
      [
        { item_id: "msemen-01", quantity: 1, hot: false },
        { item_id: "coffee-01", quantity: 1, hot: false },
      ],
      randomUUID(),
    );

    const suborder = db
      .prepare("SELECT id FROM suborders WHERE order_id = ? AND shop_id = 'dar-msemen'")
      .get(receipt.id) as { id: string };

    // Shop staff cannot touch another shop's suborder.
    const otherShop = makeStudent("journey-other-shop@ofppt-edu.ma", "TDI-2026");
    assignStaff(admin.id, { targetUserId: otherShop.id, role: "shop", shopId: "campus-bites" });
    expect(() => updateShopOrder(otherShop.id, suborder.id, "accepted")).toThrowError(
      "Shop access required",
    );

    updateShopOrder(shopOwner.id, suborder.id, "accepted");
    updateShopOrder(shopOwner.id, suborder.id, "preparing");
    updateShopOrder(shopOwner.id, suborder.id, "ready");
    updateShopOrder(shopOwner.id, suborder.id, "dispatched");
    expect(() => updateShopOrder(shopOwner.id, suborder.id, "accepted")).toThrowError(
      "Invalid status change",
    );

    // The whole order is only dispatched when every shop's bag is dispatched.
    const orderRow = db.prepare("SELECT status FROM orders WHERE id = ?").get(receipt.id) as {
      status: string;
    };
    expect(orderRow.status).toBe("preparing");
    const pauseSuborder = db
      .prepare("SELECT id FROM suborders WHERE order_id = ? AND shop_id = 'pause-cafe'")
      .get(receipt.id) as { id: string };
    updateShopOrder(admin.id, pauseSuborder.id, "accepted");
    updateShopOrder(admin.id, pauseSuborder.id, "preparing");
    updateShopOrder(admin.id, pauseSuborder.id, "ready");
    updateShopOrder(admin.id, pauseSuborder.id, "dispatched");
    const dispatchedOrder = db
      .prepare("SELECT status FROM orders WHERE id = ?")
      .get(receipt.id) as {
      status: string;
    };
    expect(dispatchedOrder.status).toBe("dispatched");

    // The stand only accepts fully dispatched orders.
    const queueBefore = getPickupQueue(standStaff.id);
    const dispatchedRow = queueBefore.find((row) => row.pickup_code === receipt.pickup_code);
    expect(dispatchedRow?.status).toBe("dispatched");

    markOrderAtStand(standStaff.id, receipt.pickup_code);
    const atStandRow = getPickupQueue(standStaff.id).find(
      (row) => row.pickup_code === receipt.pickup_code,
    );
    expect(atStandRow?.status).toBe("at_stand");

    confirmPickup(standStaff.id, receipt.pickup_code, "six_digit_code");
    const gone = getPickupQueue(standStaff.id).find(
      (row) => row.pickup_code === receipt.pickup_code,
    );
    expect(gone).toBeUndefined();

    const events = db
      .prepare("SELECT staff_name, method FROM pickup_events WHERE order_id = ?")
      .get(receipt.id) as { staff_name: string; method: string };
    expect(events.method).toBe("six_digit_code");

    // The student sees the order as picked up.
    const dbOrder = db.prepare("SELECT status FROM orders WHERE id = ?").get(receipt.id) as {
      status: string;
    };
    expect(dbOrder.status).toBe("picked_up");
  });

  it("keeps staff roles server-granted only", () => {
    const outsider = makeStudent("no-roles@ofppt-edu.ma", "TDI-2026");
    const target = makeStudent("no-roles-target@ofppt-edu.ma", "TDI-2026");
    expect(() => assignStaff(outsider.id, { targetUserId: target.id, role: "shop" })).toThrowError(
      "Admin access required",
    );
  });

  it("never grants admin through staff assignment — only the secret code", () => {
    const admin = makeStudent("code-only-admin@ofppt-edu.ma", "TDI-2026");
    const db = initDb(dbFile);
    db.prepare("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'admin')").run(
      newId(),
      admin.id,
    );
    const target = makeStudent("code-only-target@ofppt-edu.ma", "TDI-2026");
    expect(() => assignStaff(admin.id, { targetUserId: target.id, role: "admin" })).toThrowError(
      "Admin is granted only through the secret unlock code",
    );
    const account = getAccountData(target.id);
    expect(account.roles).not.toContain("admin");
  });
});
