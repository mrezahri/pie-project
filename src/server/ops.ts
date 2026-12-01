// BreakBite operations — the complete server-side business logic.
//
// Every rule that used to live in the Supabase RPC functions and RLS policies
// is enforced here, in order, inside SQLite transactions:
//   - roles are only granted server-side (adminAssignRole, claimStudent)
//   - orders: allowlist + class match, per-shop cutoff, stock reservation,
//     hot pricing, 20 MAD cap, 10-item lines, two active orders per break,
//     idempotent submission, unique 6-digit pickup codes
//   - shops: queue visibility, status progression, per-shop menu/stock edits
//   - stand: dispatched-only check-in, at-stand-only pickup confirmation
//
// The status progression intentionally keeps the full chain
// placed → accepted → preparing → ready → dispatched so the stand flow works.

import { foodImageFor, shopImageFor } from "@/lib/breakbite-images";
import { getDb, newId, nowIso, tx, type Role } from "./db";
import { listUpcomingBreaks, startOfCasablancaDay } from "./breaks";
import { checkAdminCode } from "./admincode";
import { checkShopCode, ensureShopCodes, resetShopCode, setShopCode } from "./shopcodes";
import { createRateLimiter } from "./rate-limit";
import {
  MAX_CUTOFF_MINUTES,
  MAX_MENU_PRICE_MAD,
  MAX_ORDER_LINE_QUANTITY,
  MIN_CUTOFF_MINUTES,
  isValidCutoffMinutes,
  isValidHotExtra,
  isValidMenuPrice,
  isValidOrderLineQuantity,
} from "@/lib/breakbite-rules";
import type {
  AccountData,
  AdminData,
  BreakData,
  InventoryData,
  MenuItemData,
  MenuData,
  MyOrderData,
  OrderReceipt,
  PickupQueueData,
  ShopData,
  ShopQueueData,
  ShopWorkspaceData,
} from "./breakbite-types";

const ACTIVE_ORDER_STATUSES = "status NOT IN ('picked_up','cancelled','missed')";

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

export function hasRole(userId: string, role: Role): boolean {
  const row = getDb()
    .prepare("SELECT 1 AS ok FROM user_roles WHERE user_id = ? AND role = ?")
    .get(userId, role);
  return Boolean(row);
}

export function isShopMember(userId: string, shopId: string): boolean {
  const row = getDb()
    .prepare(
      `SELECT 1 AS ok
       FROM profiles p JOIN user_roles r ON r.user_id = p.id
       WHERE p.id = ? AND p.shop_id = ? AND r.role = 'shop'`,
    )
    .get(userId, shopId);
  return Boolean(row);
}

export function listRoles(userId: string): Role[] {
  const rows = getDb()
    .prepare("SELECT role FROM user_roles WHERE user_id = ?")
    .all(userId) as unknown as Array<{ role: Role }>;
  return rows.map((row) => row.role);
}

function requireRole(userId: string, role: Role): void {
  if (!hasRole(userId, role))
    throw new Error(`${role === "admin" ? "Admin" : "Shop"} access required`);
}

/**
 * Appends a non-sensitive operational event. Callers must never pass passwords,
 * unlock codes, session tokens, or other secret material in `detail`.
 */
export function recordAudit(
  actorId: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  detail: string | null = null,
): void {
  getDb()
    .prepare(
      "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .run(
      newId(),
      actorId,
      action.slice(0, 80),
      entityType.slice(0, 40),
      entityId,
      detail,
      nowIso(),
    );
}

function recordOrderEvent(orderId: string, status: string, note: string | null = null): void {
  getDb()
    .prepare(
      "INSERT INTO order_events (id, order_id, status, note, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .run(newId(), orderId, status, note, nowIso());
}

// ---------------------------------------------------------------------------
// Menu and breaks
// ---------------------------------------------------------------------------

const menuItemColumns =
  "id, shop_id, name, name_fr, name_ar, category, price, emoji, tags, hot_extra, heatable, active, halal, image_url, description, description_fr, description_ar";

type MenuItemRow = {
  id: string;
  shop_id: string;
  name: string;
  name_fr: string;
  name_ar: string;
  category: string;
  price: number;
  emoji: string;
  tags: string;
  hot_extra: number;
  heatable: number;
  active: number;
  halal: number;
  image_url: string | null;
  description: string | null;
  description_fr: string | null;
  description_ar: string | null;
};

function toMenuItem(row: MenuItemRow): MenuItemData {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags);
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    shop_id: row.shop_id,
    name: row.name,
    name_fr: row.name_fr,
    name_ar: row.name_ar,
    category: row.category,
    price: Number(row.price),
    emoji: row.emoji,
    tags,
    hot_extra: Number(row.hot_extra),
    heatable: Boolean(row.heatable),
    active: Boolean(row.active),
    halal: Boolean(row.halal),
    image_url: row.image_url ?? foodImageFor(row.category, row.id),
    description: row.description,
    description_fr: row.description_fr,
    description_ar: row.description_ar,
  };
}

export function getMenuData(): MenuData {
  const db = getDb();
  const items = (
    db
      .prepare(
        `SELECT ${menuItemColumns} FROM menu_items
         WHERE active = 1 AND halal = 1
           AND shop_id IN (SELECT id FROM shops WHERE active = 1)
         ORDER BY category, name`,
      )
      .all() as unknown as MenuItemRow[]
  ).map(toMenuItem);
  const shops = db
    .prepare(
      `SELECT id, name, cutoff_minutes, tagline, image_url FROM shops
       WHERE active = 1 AND halal_approved = 1 AND contract_approved = 1
       ORDER BY name`,
    )
    .all() as unknown as ShopData[];
  const inventory = db
    .prepare("SELECT item_id, break_id, stock FROM inventory")
    .all() as unknown as InventoryData[];
  const breaks = listUpcomingBreaks();
  return { items, shops, inventory, breaks };
}

export function getActiveBreaks(): BreakData[] {
  return listUpcomingBreaks();
}

export function getActiveGroups(): Array<{ id: string; name: string }> {
  return getDb()
    .prepare("SELECT id, name FROM class_groups WHERE active = 1")
    .all() as unknown as Array<{ id: string; name: string }>;
}

export function getProfileClassTag(userId: string): string | null {
  const row = getDb().prepare("SELECT class_tag FROM profiles WHERE id = ?").get(userId) as
    { class_tag: string | null } | undefined;
  return row?.class_tag ?? null;
}

export function listFavoriteIds(userId: string): string[] {
  return (
    getDb()
      .prepare("SELECT item_id FROM favorites WHERE user_id = ? ORDER BY created_at DESC")
      .all(userId) as unknown as Array<{ item_id: string }>
  ).map((row) => row.item_id);
}

/** Adds or removes a saved item. Any signed-in account can keep favourites. */
export function setFavorite(userId: string, itemId: string, favorite: boolean): boolean {
  return tx(() => {
    const db = getDb();
    const item = db
      .prepare(
        `SELECT m.id FROM menu_items m JOIN shops s ON s.id = m.shop_id
         WHERE m.id = ? AND m.active = 1 AND s.active = 1`,
      )
      .get(itemId) as { id: string } | undefined;
    if (!item) throw new Error("Menu item unavailable");
    if (favorite) {
      db.prepare(
        "INSERT INTO favorites (user_id, item_id, created_at) VALUES (?, ?, ?) ON CONFLICT (user_id, item_id) DO NOTHING",
      ).run(userId, itemId, nowIso());
    } else {
      db.prepare("DELETE FROM favorites WHERE user_id = ? AND item_id = ?").run(userId, itemId);
    }
    recordAudit(userId, favorite ? "favorite.add" : "favorite.remove", "menu_item", itemId);
    return favorite;
  });
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export function getAccountData(userId: string): AccountData {
  const db = getDb();
  const profile = db
    .prepare(
      "SELECT display_name, class_tag, phone, shop_id, student_id, locale FROM profiles WHERE id = ?",
    )
    .get(userId) as AccountData["profile"] | undefined;
  return {
    userId,
    profile: profile ?? null,
    roles: listRoles(userId),
    favorites: listFavoriteIds(userId),
  };
}

export function saveProfileLocale(userId: string, locale: string): void {
  getDb()
    .prepare("UPDATE profiles SET locale = ?, updated_at = ? WHERE id = ?")
    .run(locale, nowIso(), userId);
}

/** Port of claim_student_account: links a signed-in account to an allowlisted national ID. */
export function claimStudent(
  userId: string,
  input: { studentId: string; displayName: string; classTag: string; phone?: string | undefined },
): void {
  tx(() => {
    const db = getDb();
    const user = db.prepare("SELECT email_verified_at FROM users WHERE id = ?").get(userId) as
      { email_verified_at: string | null } | undefined;
    if (!user?.email_verified_at) throw new Error("Verify your email first");

    const studentId = input.studentId.trim();
    const allowRow = db
      .prepare(
        "SELECT display_name, class_tag FROM student_allowlist WHERE student_id = ? AND enabled = 1",
      )
      .get(studentId) as { display_name: string | null; class_tag: string | null } | undefined;
    if (!allowRow) throw new Error("National ID is not on the active list");
    if (
      allowRow.class_tag !== null &&
      allowRow.class_tag.trim().toLowerCase() !== (input.classTag ?? "").trim().toLowerCase()
    ) {
      throw new Error("Class does not match");
    }
    const linked = db
      .prepare("SELECT id FROM profiles WHERE student_id = ? AND id <> ?")
      .get(studentId, userId) as { id: string } | undefined;
    if (linked) throw new Error("National ID is already linked");

    db.prepare(
      "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'student') ON CONFLICT (user_id, role) DO NOTHING",
    ).run(newId(), userId);
    db.prepare(
      "UPDATE profiles SET student_id = ?, display_name = ?, class_tag = ?, phone = ?, updated_at = ? WHERE id = ?",
    ).run(
      studentId,
      input.displayName.trim() || null,
      input.classTag.trim() || null,
      input.phone?.trim() || null,
      nowIso(),
      userId,
    );
  });
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export type OrderLineInput = { item_id: string; quantity: number; hot: boolean };

/** Port of create_order: validates and transactionally places an order. */
export function createOrder(
  userId: string,
  breakId: string,
  items: OrderLineInput[],
  idempotencyKey: string,
): OrderReceipt {
  return tx(() => {
    const db = getDb();
    if (!hasRole(userId, "student")) throw new Error("Student account required");

    const profile = db
      .prepare("SELECT class_tag, student_id FROM profiles WHERE id = ?")
      .get(userId) as { class_tag: string | null; student_id: string | null } | undefined;
    if (!profile?.student_id) throw new Error("Link your national ID before ordering");

    const allowRow = db
      .prepare("SELECT class_tag FROM student_allowlist WHERE student_id = ? AND enabled = 1")
      .get(profile.student_id.trim()) as { class_tag: string | null } | undefined;
    if (!allowRow) throw new Error("Student access is not active");
    if (
      allowRow.class_tag !== null &&
      allowRow.class_tag.trim().toLowerCase() !== (profile.class_tag ?? "").trim().toLowerCase()
    ) {
      throw new Error("Student class does not match the active list");
    }

    if (!idempotencyKey) throw new Error("Order request is missing its safety key");
    const existing = db
      .prepare(
        "SELECT id, pickup_code, status, total FROM orders WHERE student_id = ? AND idempotency_key = ?",
      )
      .get(userId, idempotencyKey) as OrderReceipt | undefined;
    if (existing) return existing;

    const studentClass = profile.class_tag?.trim().toLowerCase() ?? "";
    const groups = getActiveGroups();
    const breakRow = listUpcomingBreaks().find(
      (entry) =>
        entry.id === breakId &&
        Date.parse(entry.starts_at) > Date.now() &&
        Date.parse(entry.ends_at) > Date.now() &&
        groups.some(
          (group) =>
            entry.group_id === group.id &&
            (group.name === "All students" || group.name.trim().toLowerCase() === studentClass),
        ),
    );
    if (!breakRow) throw new Error("Choose an upcoming break for your class");

    if (!Array.isArray(items) || items.length === 0) throw new Error("Your bag is empty");

    const seenItemIds = new Set<string>();
    for (const line of items) {
      if (!line || typeof line !== "object" || !line.item_id) {
        throw new Error(
          "Each item must have a valid ID, quantity from 1 to 10, and a true/false hot choice",
        );
      }
      if (seenItemIds.has(line.item_id))
        throw new Error("Each menu item may appear only once in an order");
      seenItemIds.add(line.item_id);
      if (!isValidOrderLineQuantity(line.quantity) || typeof line.hot !== "boolean") {
        throw new Error(
          "Each item must have a valid ID, quantity from 1 to 10, and a true/false hot choice",
        );
      }
    }

    const activeOrders = db
      .prepare(
        `SELECT COUNT(*) AS n FROM orders WHERE student_id = ? AND break_id = ? AND ${ACTIVE_ORDER_STATUSES}`,
      )
      .get(userId, breakId) as { n: number };
    if (activeOrders.n >= 2) throw new Error("Maximum two active orders per break");

    const now = Date.now();
    const orderedLines = [...items].sort((a, b) => a.item_id.localeCompare(b.item_id));
    const reserved: Array<{ item: MenuItemRow; quantity: number; hot: boolean; unit: number }> = [];
    let total = 0;

    for (const line of orderedLines) {
      const item = db
        .prepare(
          `SELECT ${menuItemColumns} FROM menu_items WHERE id = ? AND active = 1 AND halal = 1`,
        )
        .get(line.item_id) as MenuItemRow | undefined;
      if (!item) throw new Error("Menu item unavailable");

      const shop = db
        .prepare(
          "SELECT cutoff_minutes FROM shops WHERE id = ? AND active = 1 AND halal_approved = 1 AND contract_approved = 1",
        )
        .get(item.shop_id) as { cutoff_minutes: number } | undefined;
      if (!shop) throw new Error("Shop is not approved");

      if (now >= Date.parse(breakRow.starts_at) - shop.cutoff_minutes * 60_000) {
        throw new Error("Ordering has closed");
      }

      if (line.hot && !item.heatable) throw new Error("Hot option unavailable");

      const unit = Number(item.price) + (line.hot ? Number(item.hot_extra) : 0);
      if (unit > MAX_MENU_PRICE_MAD) throw new Error("Maximum item price is 20 MAD");

      db.prepare(
        "INSERT INTO inventory (item_id, break_id, stock) VALUES (?, ?, 50) ON CONFLICT (item_id, break_id) DO NOTHING",
      ).run(item.id, breakId);
      const reservation = db
        .prepare(
          "UPDATE inventory SET stock = stock - ? WHERE item_id = ? AND break_id = ? AND stock >= ?",
        )
        .run(line.quantity, item.id, breakId, line.quantity);
      if (reservation.changes === 0) throw new Error("Not enough stock");

      total += unit * line.quantity;
      reserved.push({ item, quantity: line.quantity, hot: line.hot, unit });
    }

    let pickupCode = "";
    for (;;) {
      pickupCode = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
      const clash = db
        .prepare("SELECT 1 AS taken FROM orders WHERE pickup_code = ?")
        .get(pickupCode);
      if (!clash) break;
    }

    const orderId = newId();
    db.prepare(
      "INSERT INTO orders (id, student_id, break_id, break_label, pickup_code, idempotency_key, status, total, created_at) VALUES (?, ?, ?, ?, ?, ?, 'placed', ?, ?)",
    ).run(
      orderId,
      userId,
      breakId,
      breakRow.label,
      pickupCode,
      idempotencyKey,
      Math.round(total * 100) / 100,
      nowIso(),
    );
    recordOrderEvent(orderId, "placed", `Order placed for ${breakRow.label}`);

    const insertItem = db.prepare(
      "INSERT INTO order_items (id, order_id, item_id, shop_id, quantity, hot, unit_price) VALUES (?, ?, ?, ?, ?, ?, ?)",
    );
    for (const entry of reserved) {
      insertItem.run(
        newId(),
        orderId,
        entry.item.id,
        entry.item.shop_id,
        entry.quantity,
        entry.hot ? 1 : 0,
        entry.unit,
      );
    }
    const insertSuborder = db.prepare(
      "INSERT INTO suborders (id, order_id, shop_id, status) VALUES (?, ?, ?, 'placed')",
    );
    for (const shopId of new Set(reserved.map((entry) => entry.item.shop_id))) {
      insertSuborder.run(newId(), orderId, shopId);
    }

    return {
      id: orderId,
      pickup_code: pickupCode,
      status: "placed",
      total: Math.round(total * 100) / 100,
    };
  });
}

export function getMyOrders(userId: string): MyOrderData[] {
  const db = getDb();
  const orders = db
    .prepare(
      `SELECT id, break_id, break_label, pickup_code, status, total, created_at,
              accepted_at, preparing_at, ready_at, dispatched_at, at_stand_at, picked_up_at, cancelled_at
       FROM orders WHERE student_id = ? ORDER BY created_at DESC LIMIT 50`,
    )
    .all(userId) as unknown as Array<
    Omit<MyOrderData, "break" | "items" | "events"> & { break_label: string | null }
  >;
  if (!orders.length) return [];

  const ids = orders.map((order) => order.id);
  const placeholders = ids.map(() => "?").join(",");
  const items = db
    .prepare(
      `SELECT order_id, item_id, shop_id, quantity, hot, unit_price FROM order_items
       WHERE order_id IN (${placeholders})`,
    )
    .all(...ids) as unknown as MyOrderData["items"];
  const eventRows = db
    .prepare(
      `SELECT order_id, status, note, created_at FROM order_events
       WHERE order_id IN (${placeholders}) ORDER BY created_at`,
    )
    .all(...ids) as unknown as Array<{
    order_id: string;
    status: string;
    note: string | null;
    created_at: string;
  }>;
  const breakLabels = new Map(
    listUpcomingBreaks().map((entry) => [
      entry.id,
      { id: entry.id, label: entry.label, starts_at: entry.starts_at },
    ]),
  );
  const eventsByOrder = new Map<string, MyOrderData["events"]>();
  for (const event of eventRows) {
    const bucket = eventsByOrder.get(event.order_id) ?? [];
    bucket.push({ status: event.status, note: event.note, created_at: event.created_at });
    eventsByOrder.set(event.order_id, bucket);
  }
  return orders.map((order) => ({
    ...order,
    break:
      breakLabels.get(order.break_id) ??
      (order.break_label
        ? { id: order.break_id, label: order.break_label, starts_at: order.created_at }
        : null),
    events: eventsByOrder.get(order.id) ?? [],
    items: items.filter((line) => line.order_id === order.id),
  }));
}

/** Port of cancel_order: only freshly placed orders can be cancelled; stock is returned. */
export function cancelOrder(userId: string, orderId: string): void {
  tx(() => {
    const db = getDb();
    const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as
      { id: string; student_id: string; break_id: string; status: string } | undefined;
    if (!order || (order.student_id !== userId && !hasRole(userId, "admin")))
      throw new Error("Order not found");
    if (order.status !== "placed") throw new Error("Order can no longer be cancelled");
    const progressed = db
      .prepare("SELECT 1 AS busy FROM suborders WHERE order_id = ? AND status <> 'placed'")
      .get(orderId);
    if (progressed) throw new Error("Order can no longer be cancelled");

    db.prepare(
      `UPDATE inventory SET stock = stock + (
         SELECT COALESCE(SUM(oi.quantity), 0) FROM order_items oi
         WHERE oi.order_id = ? AND oi.item_id = inventory.item_id
       )
       WHERE break_id = ? AND item_id IN (SELECT item_id FROM order_items WHERE order_id = ?)`,
    ).run(orderId, order.break_id, orderId);
    db.prepare("UPDATE suborders SET status = 'cancelled' WHERE order_id = ?").run(orderId);
    db.prepare("UPDATE orders SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(
      nowIso(),
      orderId,
    );
    recordOrderEvent(orderId, "cancelled", "Cancelled before preparation started");
  });
}

// ---------------------------------------------------------------------------
// Shop workspace
// ---------------------------------------------------------------------------

export function getShopQueueData(userId: string, shopId?: string): ShopWorkspaceData {
  const db = getDb();
  const profile = db.prepare("SELECT shop_id FROM profiles WHERE id = ?").get(userId) as
    { shop_id: string | null } | undefined;
  const roles = listRoles(userId);
  const isAdmin = roles.includes("admin");
  const isShop = roles.includes("shop");
  if (!isAdmin && !isShop) throw new Error("Shop access required");

  const shops = db
    .prepare(
      "SELECT id, name, cutoff_minutes, tagline, image_url FROM shops WHERE active = 1 ORDER BY name",
    )
    .all() as unknown as ShopData[];
  const targetShopId = isAdmin ? shopId : (profile?.shop_id ?? undefined);
  const accessible = shops.filter(
    (shop) =>
      (isAdmin || shop.id === profile?.shop_id) && (!targetShopId || shop.id === targetShopId),
  );
  const selectedShop = accessible[0] ?? null;
  if (!selectedShop) {
    return {
      shops: accessible,
      selectedShop: null,
      orders: [],
      stats: { openOrders: 0, accepted: 0, ready: 0, revenueToday: 0, itemCount: 0 },
    };
  }
  const orders = shopOrderQueue(userId, selectedShop.id);
  const startOfDay = startOfCasablancaDay();
  const today = db
    .prepare(
      `SELECT COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue,
              COALESCE(SUM(oi.quantity), 0) AS items
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE oi.shop_id = ? AND o.created_at >= ? AND o.status <> 'cancelled'`,
    )
    .get(selectedShop.id, startOfDay) as { revenue: number; items: number };
  return {
    shops: accessible,
    selectedShop,
    orders,
    stats: {
      openOrders: orders.length,
      accepted: orders.filter((order) => order.suborder_status === "accepted").length,
      ready: orders.filter((order) => order.suborder_status === "ready").length,
      revenueToday: Number(today.revenue),
      itemCount: Number(today.items),
    },
  };
}

/** Port of shop_order_queue. */
function shopOrderQueue(userId: string, shopId: string): ShopQueueData[] {
  if (!hasRole(userId, "admin") && !(hasRole(userId, "shop") && isShopMember(userId, shopId))) {
    throw new Error("Shop access required");
  }
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT so.id AS suborder_id, so.status AS suborder_status, o.id AS order_id,
              o.pickup_code, o.status AS order_status, o.total, o.created_at,
              p.display_name AS student_name, p.class_tag, o.break_id, o.break_label
       FROM suborders so
       JOIN orders o ON o.id = so.order_id
       JOIN profiles p ON p.id = o.student_id
       WHERE so.shop_id = ? AND so.status NOT IN ('picked_up', 'cancelled')
       ORDER BY o.created_at`,
    )
    .all(shopId) as unknown as Array<{
    suborder_id: string;
    suborder_status: string;
    order_id: string;
    pickup_code: string;
    order_status: string;
    total: number;
    created_at: string;
    student_name: string | null;
    class_tag: string | null;
    break_id: string;
    break_label: string | null;
  }>;
  if (!rows.length) return [];

  const placeholders = rows.map(() => "?").join(",");
  const itemRows = db
    .prepare(
      `SELECT oi.order_id, oi.quantity, oi.hot, oi.unit_price, m.name
       FROM order_items oi JOIN menu_items m ON m.id = oi.item_id
       WHERE oi.order_id IN (${placeholders}) AND oi.shop_id = ?
       ORDER BY m.name`,
    )
    .all(...rows.map((row) => row.order_id), shopId) as unknown as Array<{
    order_id: string;
    quantity: number;
    hot: number;
    unit_price: number;
    name: string;
  }>;

  const breakLabels = new Map(listUpcomingBreaks().map((entry) => [entry.id, entry.label]));
  const itemsByOrder = new Map<string, ShopQueueData["items"]>();
  for (const line of itemRows) {
    const bucket = itemsByOrder.get(line.order_id) ?? [];
    bucket.push({
      name: line.name,
      quantity: line.quantity,
      hot: Boolean(line.hot),
      unitPrice: Number(line.unit_price),
    });
    itemsByOrder.set(line.order_id, bucket);
  }

  return rows.map((row) => ({
    suborder_id: row.suborder_id,
    order_id: row.order_id,
    pickup_code: row.pickup_code,
    order_status: row.order_status,
    suborder_status: row.suborder_status,
    student_name: row.student_name ?? "",
    class_tag: row.class_tag ?? "",
    break_label: row.break_label ?? breakLabels.get(row.break_id) ?? null,
    items: itemsByOrder.get(row.order_id) ?? [],
    total: Number(row.total),
  }));
}

/** Port of update_shop_order with the full progression through dispatched. */
export function updateShopOrder(userId: string, suborderId: string, status: string): void {
  tx(() => {
    const db = getDb();
    const suborder = db.prepare("SELECT * FROM suborders WHERE id = ?").get(suborderId) as
      { id: string; order_id: string; shop_id: string; status: string } | undefined;
    if (
      !suborder ||
      !(
        hasRole(userId, "admin") ||
        (hasRole(userId, "shop") && isShopMember(userId, suborder.shop_id))
      )
    ) {
      throw new Error("Shop access required");
    }

    const valid =
      (suborder.status === "placed" && status === "accepted") ||
      (suborder.status === "accepted" && status === "preparing") ||
      (suborder.status === "preparing" && (status === "ready" || status === "dispatched")) ||
      (suborder.status === "ready" && status === "dispatched");
    if (!valid) throw new Error("Invalid status change");

    db.prepare("UPDATE suborders SET status = ? WHERE id = ?").run(status, suborderId);
    const pending = db
      .prepare(
        "SELECT 1 AS busy FROM suborders WHERE order_id = ? AND status NOT IN ('dispatched','at_stand','picked_up')",
      )
      .get(suborder.order_id);
    const nextStatus = pending ? "preparing" : "dispatched";
    const stamp = nowIso();
    const stampColumn =
      status === "accepted"
        ? "accepted_at"
        : status === "preparing"
          ? "preparing_at"
          : status === "ready"
            ? "ready_at"
            : status === "dispatched"
              ? "dispatched_at"
              : null;
    db.prepare(
      `UPDATE orders SET status = ?${stampColumn ? `, ${stampColumn} = ?` : ""}
       WHERE id = ? AND status NOT IN ('at_stand','picked_up','cancelled')`,
    ).run(
      ...(stampColumn ? [nextStatus, stamp, suborder.order_id] : [nextStatus, suborder.order_id]),
    );
    recordOrderEvent(suborder.order_id, status, `Shop marked ${status}`);
  });
}

// ---------------------------------------------------------------------------
// Menu management
// ---------------------------------------------------------------------------

/** Port of the saveMenuItem server rule: admins or the item's own shop. */
export function saveMenuItemPrice(userId: string, itemId: string, price: number): void {
  const db = getDb();
  const isAdmin = hasRole(userId, "admin");
  const account = db.prepare("SELECT shop_id FROM profiles WHERE id = ?").get(userId) as
    { shop_id: string | null } | undefined;
  const item = db
    .prepare("SELECT shop_id, heatable, hot_extra FROM menu_items WHERE id = ?")
    .get(itemId) as { shop_id: string; heatable: number; hot_extra: number } | undefined;
  if (!item) throw new Error("Menu item unavailable");
  const member = isShopMember(userId, item.shop_id);
  if (!isAdmin && !member) throw new Error("Shop access required");
  if (!isValidMenuPrice(price))
    throw new Error(`Price must be between 0 and ${MAX_MENU_PRICE_MAD} MAD`);
  if (item.heatable && !isValidHotExtra(Number(item.hot_extra))) {
    throw new Error("Heated price extra must be between 2 and 5 MAD");
  }
  if (item.heatable && price + Number(item.hot_extra) > MAX_MENU_PRICE_MAD) {
    throw new Error("Heated item total cannot exceed 20 MAD");
  }
  if (!isAdmin && item.shop_id !== account?.shop_id) {
    throw new Error("You can only edit products from your shop");
  }
  const result = db.prepare("UPDATE menu_items SET price = ? WHERE id = ?").run(price, itemId);
  if (result.changes === 0) throw new Error("Could not save this price");
}

export function createMenuItem(
  userId: string,
  input: {
    shopId: string;
    name: string;
    nameFr: string;
    nameAr: string;
    category: string;
    price: number;
    emoji: string;
    description?: string | undefined;
    descriptionFr?: string | undefined;
    descriptionAr?: string | undefined;
    imageUrl?: string | undefined;
  },
): string {
  requireRole(userId, "admin");
  const db = getDb();
  const { name, nameFr, nameAr, category, price, emoji, shopId } = input;
  if (![name, nameFr, nameAr].every((value) => value.trim().length > 0 && value.length <= 80)) {
    throw new Error("Enter product names in English, French, and Arabic (max 80 characters)");
  }
  if (!/^[\p{L}\p{N} _-]{2,40}$/u.test(category)) throw new Error("Invalid category");
  if (!isValidMenuPrice(price)) throw new Error("Price must be between 0 and 20 MAD");
  const shop = db.prepare("SELECT id FROM shops WHERE id = ?").get(shopId) as
    { id: string } | undefined;
  if (!shop) throw new Error("Choose a valid partner shop");
  const id = `item-${newId()}`;
  db.prepare(
    `INSERT INTO menu_items
      (id, shop_id, name, name_fr, name_ar, category, price, emoji, tags, hot_extra, heatable, active, halal,
       image_url, description, description_fr, description_ar, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, '[]', 0, 0, 1, 1, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    shopId,
    name.trim(),
    nameFr.trim(),
    nameAr.trim(),
    category,
    price,
    emoji.trim().slice(0, 8) || "🍽️",
    cleanImageUrl(input.imageUrl) ?? foodImageFor(category, id),
    cleanText(input.description, 400),
    cleanText(input.descriptionFr, 400),
    cleanText(input.descriptionAr, 400),
    nowIso(),
  );
  recordAudit(userId, "product.create", "menu_item", id, name.trim());
  return id;
}

/** Only same-origin uploaded paths or https URLs are accepted; no data: or file: URLs. */
function cleanImageUrl(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/images/") || trimmed.startsWith("/uploads/"))
    return trimmed.slice(0, 300);
  try {
    const url = new URL(trimmed);
    if (url.protocol === "https:") return url.toString().slice(0, 300);
  } catch {
    return null;
  }
  return null;
}

function cleanText(value: string | undefined | null, max: number): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

/** Edits an existing product. Admins only; shop staff use the price endpoint. */
export function updateMenuItem(
  userId: string,
  itemId: string,
  input: {
    name?: string | undefined;
    nameFr?: string | undefined;
    nameAr?: string | undefined;
    description?: string | undefined;
    descriptionFr?: string | undefined;
    descriptionAr?: string | undefined;
    imageUrl?: string | undefined;
    heatable?: boolean | undefined;
    hotExtra?: number | undefined;
  },
): void {
  requireRole(userId, "admin");
  const db = getDb();
  const item = db.prepare("SELECT * FROM menu_items WHERE id = ?").get(itemId) as
    (MenuItemRow & { shop_id: string }) | undefined;
  if (!item) throw new Error("Menu item unavailable");
  const heatable = input.heatable ?? Boolean(item.heatable);
  const hotExtra = input.hotExtra ?? Number(item.hot_extra);
  if (heatable && !isValidHotExtra(hotExtra)) {
    throw new Error("Heated price extra must be between 2 and 5 MAD");
  }
  const nextHotExtra = heatable ? hotExtra : 0;
  if (Number(item.price) + nextHotExtra > MAX_MENU_PRICE_MAD) {
    throw new Error("Heated item total cannot exceed 20 MAD");
  }
  const nextName = cleanText(input.name, 80) ?? item.name;
  db.prepare(
    `UPDATE menu_items SET name = ?, name_fr = ?, name_ar = ?, description = ?,
       description_fr = ?, description_ar = ?, image_url = ?, heatable = ?, hot_extra = ?
     WHERE id = ?`,
  ).run(
    nextName,
    cleanText(input.nameFr, 80) ?? item.name_fr,
    cleanText(input.nameAr, 80) ?? item.name_ar,
    input.description === undefined ? item.description : cleanText(input.description, 400),
    input.descriptionFr === undefined ? item.description_fr : cleanText(input.descriptionFr, 400),
    input.descriptionAr === undefined ? item.description_ar : cleanText(input.descriptionAr, 400),
    input.imageUrl === undefined ? item.image_url : cleanImageUrl(input.imageUrl),
    heatable ? 1 : 0,
    nextHotExtra,
    itemId,
  );
  recordAudit(userId, "product.update", "menu_item", itemId, nextName);
}

export function setMenuItemActive(userId: string, itemId: string, active: boolean): void {
  requireRole(userId, "admin");
  const result = getDb()
    .prepare("UPDATE menu_items SET active = ? WHERE id = ?")
    .run(active ? 1 : 0, itemId);
  if (result.changes === 0) throw new Error("Could not update this product");
  recordAudit(userId, active ? "product.publish" : "product.unpublish", "menu_item", itemId);
}

export function saveItemStock(
  userId: string,
  itemId: string,
  breakId: string,
  stock: number,
): void {
  if (!Number.isInteger(stock) || stock < 0 || stock > 500)
    throw new Error("Stock must be between 0 and 500");
  const db = getDb();
  const isAdmin = hasRole(userId, "admin");
  const item = db.prepare("SELECT shop_id FROM menu_items WHERE id = ?").get(itemId) as
    { shop_id: string } | undefined;
  if (!item) throw new Error("Menu item unavailable");
  const member = isShopMember(userId, item.shop_id);
  if (!isAdmin && !member) throw new Error("Shop access required");
  db.prepare(
    "INSERT INTO inventory (item_id, break_id, stock) VALUES (?, ?, ?) ON CONFLICT (item_id, break_id) DO UPDATE SET stock = excluded.stock",
  ).run(itemId, breakId, stock);
}

export function saveShopCutoff(userId: string, shopId: string, cutoffMinutes: number): void {
  requireRole(userId, "admin");
  if (!isValidCutoffMinutes(cutoffMinutes)) {
    throw new Error(
      `Order cutoff must be between ${MIN_CUTOFF_MINUTES} and ${MAX_CUTOFF_MINUTES} minutes`,
    );
  }
  const result = getDb()
    .prepare("UPDATE shops SET cutoff_minutes = ? WHERE id = ?")
    .run(cutoffMinutes, shopId);
  if (result.changes === 0) throw new Error("Could not save this order cutoff");
  recordAudit(userId, "shop.cutoff", "shop", shopId, String(cutoffMinutes));
}

// ---------------------------------------------------------------------------
// Operator settings (typed key/value store)
// ---------------------------------------------------------------------------

const SETTINGS_KEYS = new Set(["campus_name", "campus_city", "currency", "order_cap_mad"]);

export function saveSetting(userId: string, key: string, value: string): void {
  requireRole(userId, "admin");
  if (!SETTINGS_KEYS.has(key)) throw new Error("Unknown setting");
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 120) throw new Error("Setting value must be 1–120 characters");
  getDb()
    .prepare(
      "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    )
    .run(key, trimmed, nowIso());
  recordAudit(userId, "settings.update", "setting", key);
}

// ---------------------------------------------------------------------------
// Stand workspace
// ---------------------------------------------------------------------------

/** Port of pickup_queue. */
export function getPickupQueue(userId: string): PickupQueueData[] {
  if (!hasRole(userId, "stand") && !hasRole(userId, "admin")) {
    throw new Error("Pickup staff access required");
  }
  const db = getDb();
  const orders = db
    .prepare(
      `SELECT o.id AS order_id, o.pickup_code, o.status, o.total, o.break_id, o.break_label,
              p.display_name AS student_name, p.class_tag
       FROM orders o JOIN profiles p ON p.id = o.student_id
       WHERE o.status IN ('dispatched', 'at_stand')
       ORDER BY o.created_at`,
    )
    .all() as unknown as Array<{
    order_id: string;
    pickup_code: string;
    status: string;
    total: number;
    break_id: string;
    break_label: string | null;
    student_name: string | null;
    class_tag: string | null;
  }>;
  if (!orders.length) return [];

  const placeholders = orders.map(() => "?").join(",");
  const itemRows = db
    .prepare(
      `SELECT oi.order_id, oi.quantity, m.name, s.name AS shop
       FROM order_items oi
       JOIN menu_items m ON m.id = oi.item_id
       JOIN shops s ON s.id = oi.shop_id
       WHERE oi.order_id IN (${placeholders})
       ORDER BY m.name`,
    )
    .all(...orders.map((order) => order.order_id)) as unknown as Array<{
    order_id: string;
    quantity: number;
    name: string;
    shop: string;
  }>;

  const breakLabels = new Map(listUpcomingBreaks().map((entry) => [entry.id, entry.label]));
  const itemsByOrder = new Map<string, PickupQueueData["items"]>();
  for (const line of itemRows) {
    const bucket = itemsByOrder.get(line.order_id) ?? [];
    bucket.push({ name: line.name, quantity: line.quantity, shop: line.shop });
    itemsByOrder.set(line.order_id, bucket);
  }
  return orders.map((order) => ({
    order_id: order.order_id,
    pickup_code: order.pickup_code,
    status: order.status,
    student_name: order.student_name ?? "",
    class_tag: order.class_tag ?? "",
    break_label: order.break_label ?? breakLabels.get(order.break_id) ?? null,
    items: itemsByOrder.get(order.order_id) ?? [],
    total: Number(order.total),
  }));
}

/** Port of mark_order_at_stand: every shop bag must have arrived. */
export function markOrderAtStand(userId: string, pickupCode: string): void {
  tx(() => {
    const db = getDb();
    if (!hasRole(userId, "stand") && !hasRole(userId, "admin"))
      throw new Error("Pickup staff required");
    const order = db.prepare("SELECT * FROM orders WHERE pickup_code = ?").get(pickupCode) as
      { id: string; status: string } | undefined;
    const pending = order
      ? db
          .prepare("SELECT 1 AS busy FROM suborders WHERE order_id = ? AND status <> 'dispatched'")
          .get(order.id)
      : null;
    if (!order || order.status !== "dispatched" || pending)
      throw new Error("All shop bags must arrive");
    db.prepare("UPDATE orders SET status = 'at_stand', at_stand_at = ? WHERE id = ?").run(
      nowIso(),
      order.id,
    );
    db.prepare("UPDATE suborders SET status = 'at_stand' WHERE order_id = ?").run(order.id);
    recordOrderEvent(order.id, "at_stand", "Bags delivered to the pickup stand");
  });
}

/** Port of confirm_pickup. */
export function confirmPickup(userId: string, pickupCode: string, method = "code"): void {
  tx(() => {
    const db = getDb();
    if (!hasRole(userId, "stand") && !hasRole(userId, "admin"))
      throw new Error("Pickup staff required");
    const order = db.prepare("SELECT * FROM orders WHERE pickup_code = ?").get(pickupCode) as
      { id: string; status: string } | undefined;
    if (!order || order.status !== "at_stand") throw new Error("Order is not ready for pickup");
    const profile = db.prepare("SELECT display_name FROM profiles WHERE id = ?").get(userId) as
      { display_name: string | null } | undefined;
    db.prepare(
      "INSERT INTO pickup_events (id, order_id, staff_name, method, picked_at) VALUES (?, ?, ?, ?, ?)",
    ).run(newId(), order.id, profile?.display_name || "Pickup staff", method, nowIso());
    db.prepare("UPDATE orders SET status = 'picked_up', picked_up_at = ? WHERE id = ?").run(
      nowIso(),
      order.id,
    );
    db.prepare("UPDATE suborders SET status = 'picked_up' WHERE order_id = ?").run(order.id);
    recordOrderEvent(order.id, "picked_up", `Handed over at the stand (${method})`);
  });
}

// ---------------------------------------------------------------------------
// Admin workspace
// ---------------------------------------------------------------------------

export function getAdminData(userId: string): AdminData {
  requireRole(userId, "admin");
  const db = getDb();
  const shops = (
    db
      .prepare(
        "SELECT id, name, active, halal_approved, contract_approved, cutoff_minutes, tagline, image_url FROM shops ORDER BY name",
      )
      .all() as unknown as Array<{
      id: string;
      name: string;
      active: number;
      halal_approved: number;
      contract_approved: number;
      cutoff_minutes: number;
      tagline: string | null;
      image_url: string | null;
    }>
  ).map((shop) => ({
    id: shop.id,
    name: shop.name,
    active: Boolean(shop.active),
    halal_approved: Boolean(shop.halal_approved),
    contract_approved: Boolean(shop.contract_approved),
    cutoff_minutes: shop.cutoff_minutes,
    tagline: shop.tagline,
    image_url: shop.image_url,
  }));
  const students = (
    db
      .prepare(
        "SELECT student_id, display_name, class_tag, enabled FROM student_allowlist ORDER BY student_id LIMIT 100",
      )
      .all() as unknown as Array<{
      student_id: string;
      display_name: string | null;
      class_tag: string | null;
      enabled: number;
    }>
  ).map((student) => ({ ...student, enabled: Boolean(student.enabled) }));
  const schedules = (
    db
      .prepare(
        "SELECT id, group_id, weekday, starts_at, ends_at, label, active FROM schedules ORDER BY weekday, starts_at",
      )
      .all() as unknown as Array<{
      id: string;
      group_id: string;
      weekday: number;
      starts_at: string;
      ends_at: string;
      label: string;
      active: number;
    }>
  ).map((schedule) => ({ ...schedule, active: Boolean(schedule.active) }));
  const breaks = getActiveBreaks().slice(0, 50);
  const profiles = db
    .prepare(
      "SELECT id, display_name, class_tag, student_id, shop_id FROM profiles ORDER BY display_name LIMIT 100",
    )
    .all() as unknown as AdminData["accounts"];
  const roles = db.prepare("SELECT user_id, role FROM user_roles").all() as unknown as Array<{
    user_id: string;
    role: Role;
  }>;
  const accountRoles = new Map<string, Role[]>();
  for (const row of roles) {
    accountRoles.set(row.user_id, [...(accountRoles.get(row.user_id) ?? []), row.role]);
  }

  const startOfDay = startOfCasablancaDay();
  const orderStats = db
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN status NOT IN ('picked_up','cancelled','missed') THEN 1 ELSE 0 END), 0) AS active,
              COALESCE(SUM(CASE WHEN created_at >= ? AND status <> 'cancelled' THEN 1 ELSE 0 END), 0) AS today,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total ELSE 0 END), 0) AS revenue,
              COALESCE(SUM(CASE WHEN created_at >= ? AND status <> 'cancelled' THEN total ELSE 0 END), 0) AS revenue_today
       FROM orders`,
    )
    .get(startOfDay, startOfDay) as {
    total: number;
    active: number;
    today: number;
    revenue: number;
    revenue_today: number;
  };
  const studentsActive = db
    .prepare("SELECT COUNT(*) AS n FROM student_allowlist WHERE enabled = 1")
    .get() as { n: number };
  const accountsCount = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  const shopsCount = db
    .prepare("SELECT COUNT(*) AS total, COALESCE(SUM(active), 0) AS active FROM shops")
    .get() as { total: number; active: number };
  const lowStock = db.prepare("SELECT COUNT(*) AS n FROM inventory WHERE stock <= 5").get() as {
    n: number;
  };
  const ordersTotal = Number(orderStats.total);
  const revenueTotal = Number(orderStats.revenue);

  const orderRows = db
    .prepare(
      `SELECT o.id, o.pickup_code, o.status, o.total, o.created_at, o.break_label,
              COALESCE(p.display_name, 'Student') AS student_name,
              COALESCE(p.class_tag, '') AS class_tag,
              (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS item_count,
              (SELECT COUNT(DISTINCT shop_id) FROM order_items WHERE order_id = o.id) AS shop_count
       FROM orders o LEFT JOIN profiles p ON p.id = o.student_id
       ORDER BY o.created_at DESC LIMIT 100`,
    )
    .all() as unknown as AdminData["orders"];

  const auditLogs = db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.detail, a.created_at,
              p.display_name AS actor_name
       FROM audit_logs a LEFT JOIN profiles p ON p.id = a.actor_id
       ORDER BY a.created_at DESC LIMIT 100`,
    )
    .all() as unknown as AdminData["auditLogs"];

  const settings = db
    .prepare("SELECT key, value, updated_at FROM settings ORDER BY key")
    .all() as unknown as AdminData["settings"];

  return {
    shops,
    students,
    schedules,
    breaks,
    accounts: profiles.map((profile) => ({
      ...profile,
      roles: accountRoles.get(profile.id) ?? [],
    })),
    products: listAllMenuItems(),
    orders: orderRows,
    stats: {
      ordersTotal,
      ordersActive: Number(orderStats.active),
      ordersToday: Number(orderStats.today),
      revenueTotal,
      revenueToday: Number(orderStats.revenue_today),
      averageOrder: ordersTotal ? Math.round((revenueTotal / ordersTotal) * 100) / 100 : 0,
      students: Number(studentsActive.n),
      accounts: Number(accountsCount.n),
      shops: Number(shopsCount.total),
      activeShops: Number(shopsCount.active),
      lowStockItems: Number(lowStock.n),
    },
    auditLogs,
    settings,
  };
}

/** Every menu item regardless of active state, for the admin catalog editor. */
export function listAllMenuItems(): MenuItemData[] {
  return (
    getDb()
      .prepare(`SELECT ${menuItemColumns} FROM menu_items ORDER BY shop_id, category, name`)
      .all() as unknown as MenuItemRow[]
  ).map(toMenuItem);
}

/** Port of admin_import_students. */
export function importStudents(
  userId: string,
  rows: Array<{ studentId: string; displayName: string; classTag: string }>,
): number {
  requireRole(userId, "admin");
  if (!Array.isArray(rows)) throw new Error("Student records must be a list");
  const insert = getDb().prepare(
    `INSERT INTO student_allowlist (student_id, display_name, class_tag, enabled, imported_at)
     VALUES (?, ?, ?, 1, ?)
     ON CONFLICT (student_id) DO UPDATE SET
       display_name = excluded.display_name,
       class_tag = excluded.class_tag,
       enabled = 1`,
  );
  let imported = 0;
  tx(() => {
    for (const row of rows) {
      const studentId = row.studentId?.trim();
      if (!studentId) continue;
      insert.run(
        studentId,
        row.displayName?.trim() || null,
        row.classTag?.trim() || null,
        nowIso(),
      );
      imported += 1;
    }
    recordAudit(userId, "students.import", "student_allowlist", null, `${imported} records`);
  });
  return imported;
}

export function toggleStudent(userId: string, studentId: string, enabled: boolean): void {
  requireRole(userId, "admin");
  const result = getDb()
    .prepare("UPDATE student_allowlist SET enabled = ? WHERE student_id = ?")
    .run(enabled ? 1 : 0, studentId);
  if (result.changes === 0) throw new Error("Could not update student access");
  recordAudit(userId, enabled ? "student.enable" : "student.disable", "student", studentId);
}

export function approveShop(userId: string, shopId: string, approved: boolean): void {
  requireRole(userId, "admin");
  const result = getDb()
    .prepare("UPDATE shops SET halal_approved = ?, contract_approved = ? WHERE id = ?")
    .run(approved ? 1 : 0, approved ? 1 : 0, shopId);
  if (result.changes === 0) throw new Error("Could not update partner approval");
  recordAudit(userId, approved ? "shop.approve" : "shop.revoke", "shop", shopId);
}

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function saveBreakTime(
  userId: string,
  scheduleId: string,
  startsAt: string,
  endsAt: string,
): void {
  requireRole(userId, "admin");
  if (!TIME_PATTERN.test(startsAt) || !TIME_PATTERN.test(endsAt))
    throw new Error("Use HH:MM break times");
  const result = getDb()
    .prepare("UPDATE schedules SET starts_at = ?, ends_at = ? WHERE id = ?")
    .run(startsAt, endsAt, scheduleId);
  if (result.changes === 0) throw new Error("Could not save this break time");
  recordAudit(userId, "schedule.update", "schedule", scheduleId, `${startsAt}-${endsAt}`);
}

/** Port of admin_assign_role — but admin is intentionally NOT grantable here:
 * the admin role can only be obtained through the secret unlock code. */
export function assignStaff(
  userId: string,
  input: { targetUserId: string; role: Role; shopId?: string | undefined },
): void {
  tx(() => {
    if (!hasRole(userId, "admin")) throw new Error("Admin access required");
    if (input.role === "admin") {
      throw new Error("Admin is granted only through the secret unlock code");
    }
    const db = getDb();
    const target = db
      .prepare("SELECT id, email_verified_at FROM users WHERE id = ?")
      .get(input.targetUserId) as { id: string; email_verified_at: string | null } | undefined;
    if (!target) throw new Error("Account not found");
    if (!target.email_verified_at) throw new Error("The account must verify its email first");
    if (input.role === "shop") {
      if (!input.shopId) throw new Error("Choose an existing shop for shop staff");
      const shop = db.prepare("SELECT id FROM shops WHERE id = ?").get(input.shopId) as
        { id: string } | undefined;
      if (!shop) throw new Error("Choose an existing shop for shop staff");
    } else if (input.shopId) {
      throw new Error("Only shop accounts can be linked to a shop");
    }
    db.prepare(
      "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?) ON CONFLICT (user_id, role) DO NOTHING",
    ).run(newId(), input.targetUserId, input.role);
    if (input.role === "shop") {
      db.prepare("UPDATE profiles SET shop_id = ?, updated_at = ? WHERE id = ?").run(
        input.shopId ?? null,
        nowIso(),
        input.targetUserId,
      );
    }
    recordAudit(userId, "role.assign", "user", input.targetUserId, input.role);
  });
}

// ---------------------------------------------------------------------------
// Admin shop management (add / remove / password reset)
// ---------------------------------------------------------------------------

function shopSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Adds a shop (visible in the menu, with the default shop password). */
export function createShop(
  userId: string,
  input: { name: string; tagline?: string | undefined; imageUrl?: string | undefined },
): { id: string } {
  requireRole(userId, "admin");
  const name = input.name?.trim() ?? "";
  if (name.length < 2 || name.length > 40) {
    throw new Error("Shop name must be 2–40 characters");
  }
  const db = getDb();
  const base = shopSlug(name) || "shop";
  let id = base;
  for (let suffix = 2; db.prepare("SELECT 1 FROM shops WHERE id = ?").get(id); suffix += 1) {
    id = `${base}-${suffix}`;
  }
  tx(() => {
    db.prepare(
      `INSERT INTO shops (id, name, halal_approved, contract_approved, active, cutoff_minutes, tagline, image_url, created_at)
       VALUES (?, ?, 1, 1, 1, 15, ?, ?, ?)`,
    ).run(
      id,
      name,
      cleanText(input.tagline, 120),
      cleanImageUrl(input.imageUrl) ?? shopImageFor(id),
      nowIso(),
    );
    recordAudit(userId, "shop.create", "shop", id, name);
  });
  ensureShopCodes();
  return { id };
}

/** Removes (or restores) a shop. Removal is a soft delete: orders stay intact. */
export function setShopActive(userId: string, input: { shopId: string; active: boolean }): void {
  requireRole(userId, "admin");
  tx(() => {
    const result = getDb()
      .prepare("UPDATE shops SET active = ? WHERE id = ?")
      .run(input.active ? 1 : 0, input.shopId);
    if (result.changes === 0) throw new Error("Shop not found");
    recordAudit(userId, input.active ? "shop.restore" : "shop.pause", "shop", input.shopId);
  });
  ensureShopCodes();
}

/** Changes one shop's password (admin action). The value is never logged. */
export function setShopPassword(userId: string, input: { shopId: string; password: string }): void {
  requireRole(userId, "admin");
  const shop = getDb().prepare("SELECT 1 AS ok FROM shops WHERE id = ?").get(input.shopId);
  if (!shop) throw new Error("Shop not found");
  setShopCode(input.shopId, input.password);
  recordAudit(userId, "shop.password.set", "shop", input.shopId);
}

/** Restores one shop's password to the shared default (admin action). */
export function resetShopPassword(userId: string, input: { shopId: string }): void {
  requireRole(userId, "admin");
  const shop = getDb().prepare("SELECT 1 AS ok FROM shops WHERE id = ?").get(input.shopId);
  if (!shop) throw new Error("Shop not found");
  resetShopCode(input.shopId);
  recordAudit(userId, "shop.password.reset", "shop", input.shopId);
}

// ---------------------------------------------------------------------------
// Secret admin unlock (type "admin" in the app)
// ---------------------------------------------------------------------------

// Per-account throttle: 5 attempts per 5 minutes. Keyed by account so one
// caller cannot lock out everyone else.
const UNLOCK_WINDOW_MS = 5 * 60 * 1000;
const MAX_UNLOCK_ATTEMPTS = 5;
const adminUnlockLimiter = createRateLimiter(MAX_UNLOCK_ATTEMPTS, UNLOCK_WINDOW_MS);

/** Grants the admin role to a signed-in account after verifying the secret code. */
export function unlockAdminWithCode(userId: string, code: string): void {
  if (!code?.trim()) throw new Error("Enter the admin code");
  adminUnlockLimiter.consume(userId);
  if (!checkAdminCode(code)) throw new Error("Invalid admin code");

  tx(() => {
    const db = getDb();
    const user = db.prepare("SELECT email_verified_at FROM users WHERE id = ?").get(userId) as
      { email_verified_at: string | null } | undefined;
    if (!user) throw new Error("Account not found");
    if (!user.email_verified_at) throw new Error("Verify your email first");
    db.prepare(
      "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'admin') ON CONFLICT (user_id, role) DO NOTHING",
    ).run(newId(), userId);
  });
  adminUnlockLimiter.reset(userId);
}

// ---------------------------------------------------------------------------
// Shop panel unlock ("Espace boutique": choose shop + shop password)
// ---------------------------------------------------------------------------

const shopUnlockLimiter = createRateLimiter(MAX_UNLOCK_ATTEMPTS, UNLOCK_WINDOW_MS);

/** Grants shop access to a signed-in account after verifying that shop's password. */
export function unlockShopWithCode(userId: string, input: { shopId: string; code: string }): void {
  if (!input.shopId?.trim()) throw new Error("Choose your shop");
  if (!input.code?.trim()) throw new Error("Enter the shop password");
  shopUnlockLimiter.consume(userId);

  const db = getDb();
  const shop = db.prepare("SELECT id, active FROM shops WHERE id = ?").get(input.shopId) as
    { id: string; active: number } | undefined;
  if (!shop) throw new Error("Shop not found");
  if (!shop.active) throw new Error("This shop is not available");
  ensureShopCodes();
  if (!checkShopCode(input.shopId, input.code)) throw new Error("Wrong shop password");

  tx(() => {
    const user = db.prepare("SELECT email_verified_at FROM users WHERE id = ?").get(userId) as
      { email_verified_at: string | null } | undefined;
    if (!user) throw new Error("Account not found");
    if (!user.email_verified_at) throw new Error("Verify your email first");
    db.prepare(
      "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'shop') ON CONFLICT (user_id, role) DO NOTHING",
    ).run(newId(), userId);
    db.prepare("UPDATE profiles SET shop_id = ?, updated_at = ? WHERE id = ?").run(
      input.shopId,
      nowIso(),
      userId,
    );
  });
  shopUnlockLimiter.reset(userId);
}
