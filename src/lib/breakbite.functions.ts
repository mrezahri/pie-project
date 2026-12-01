// BreakBite server functions — the app's complete backend surface.
//
// All data access happens here on the server (never in the browser) against
// the self-contained SQLite backend in `src/server/`. Roles and ordering
// rules are enforced server-side; the frontend only renders results.
//
// The `src/server/` directory is server-only, so it is loaded through dynamic
// imports inside the handlers (this file is part of the client module graph
// because the browser needs the server-fn references).

import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/lib/breakbite-auth-middleware";
import {
  isValidCutoffMinutes,
  isValidOrderLineQuantity,
  selectUpcomingBreaksForClass,
} from "@/lib/breakbite-rules";
import type { Role } from "@/server/db";
import type {
  AccountData,
  AdminData,
  AdminOrderData,
  AdminStats,
  BreakData,
  MenuData,
  MenuItemData,
  MyOrderData,
  PickupQueueData,
  ShopData,
  ShopQueueData,
  ShopWorkspaceData,
} from "@/server/breakbite-types";

export type {
  AccountData,
  AdminData,
  AdminOrderData,
  AdminStats,
  BreakData,
  MenuData,
  MenuItemData,
  MyOrderData,
  PickupQueueData,
  Role,
  ShopData,
  ShopQueueData,
  ShopWorkspaceData,
};

type ShopStatus = "accepted" | "preparing" | "ready" | "dispatched";

const loadBackend = () => import("@/server/ops");

// ---------------------------------------------------------------------------
// Public storefront
// ---------------------------------------------------------------------------

export const getMenu = createServerFn({ method: "GET" }).handler(async (): Promise<MenuData> => {
  const backend = await loadBackend();
  return backend.getMenuData();
});

// ---------------------------------------------------------------------------
// Students
// ---------------------------------------------------------------------------

export const getStudentBreaks = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<BreakData[]> => {
    const backend = await loadBackend();
    const classTag = backend.getProfileClassTag(context.user.id);
    const groups = backend.getActiveGroups();
    const breaks = backend.getActiveBreaks();
    return selectUpcomingBreaksForClass(groups, breaks, classTag, Date.now());
  });

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<AccountData> => {
    const backend = await loadBackend();
    return backend.getAccountData(context.user.id);
  });

export const claimStudent = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { studentId: string; name: string; classTag: string; phone: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.claimStudent(context.user.id, {
      studentId: data.studentId,
      displayName: data.name,
      classTag: data.classTag,
      phone: data.phone || undefined,
    });
    return { success: true };
  });

// Secret admin unlock — triggered by the hidden Ctrl+Shift+A shortcut.
// The code is verified server-side (data/admin-code.txt or BREAKBITE_ADMIN_CODE).
export const unlockAdmin = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { code: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.unlockAdminWithCode(context.user.id, data.code);
    return { success: true };
  });

// Shop panel unlock — "Espace boutique" gate (choose shop + shop password).
// Passwords live server-side in data/shop-codes.txt (or BREAKBITE_SHOP_CODES).
export const unlockShop = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { shopId: string; code: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.unlockShopWithCode(context.user.id, { shopId: data.shopId, code: data.code });
    return { success: true };
  });

export const placeOrder = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator(
    (input: {
      breakId: string;
      items: Array<{ itemId: string; quantity: number; hot: boolean }>;
      idempotencyKey: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    if (!data.items.length || data.items.some((item) => !isValidOrderLineQuantity(item.quantity))) {
      throw new Error("Each order line must contain 1–10 items");
    }
    const backend = await loadBackend();
    return backend.createOrder(
      context.user.id,
      data.breakId,
      data.items.map((item) => ({ item_id: item.itemId, quantity: item.quantity, hot: item.hot })),
      data.idempotencyKey,
    );
  });

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<MyOrderData[]> => {
    const backend = await loadBackend();
    return backend.getMyOrders(context.user.id);
  });

export const cancelMyOrder = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { orderId: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.cancelOrder(context.user.id, data.orderId);
    return { success: true };
  });

// ---------------------------------------------------------------------------
// Shop workspace
// ---------------------------------------------------------------------------

export const getShopQueue = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .validator((input: { shopId?: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    return backend.getShopQueueData(context.user.id, data.shopId);
  });

export const updateShopOrder = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { suborderId: string; status: ShopStatus }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.updateShopOrder(context.user.id, data.suborderId, data.status);
    return { success: true };
  });

export const saveMenuItem = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { itemId: string; price: number }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.saveMenuItemPrice(context.user.id, data.itemId, data.price);
    return { success: true };
  });

export const createMenuItem = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator(
    (input: {
      shopId: string;
      name: string;
      nameFr: string;
      nameAr: string;
      category: string;
      price: number;
      emoji: string;
      description?: string;
      descriptionFr?: string;
      descriptionAr?: string;
      imageUrl?: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    const id = backend.createMenuItem(context.user.id, data);
    return { success: true, id };
  });

export const updateMenuItem = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator(
    (input: {
      itemId: string;
      name?: string;
      nameFr?: string;
      nameAr?: string;
      description?: string;
      descriptionFr?: string;
      descriptionAr?: string;
      imageUrl?: string;
      heatable?: boolean;
      hotExtra?: number;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    const { itemId, ...rest } = data;
    backend.updateMenuItem(context.user.id, itemId, rest);
    return { success: true };
  });

export const setMenuItemActive = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { itemId: string; active: boolean }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.setMenuItemActive(context.user.id, data.itemId, data.active);
    return { success: true };
  });

export const saveItemStock = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { itemId: string; breakId: string; stock: number }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.saveItemStock(context.user.id, data.itemId, data.breakId, data.stock);
    return { success: true };
  });

export const saveShopCutoff = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { shopId: string; cutoffMinutes: number }) => input)
  .handler(async ({ data, context }) => {
    if (!isValidCutoffMinutes(data.cutoffMinutes)) {
      throw new Error("Order cutoff must be between 10 and 30 minutes");
    }
    const backend = await loadBackend();
    backend.saveShopCutoff(context.user.id, data.shopId, data.cutoffMinutes);
    return { success: true };
  });

// ---------------------------------------------------------------------------
// Stand workspace
// ---------------------------------------------------------------------------

export const getPickupQueue = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<PickupQueueData[]> => {
    const backend = await loadBackend();
    return backend.getPickupQueue(context.user.id);
  });

export const markOrderAtStand = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { pickupCode: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.markOrderAtStand(context.user.id, data.pickupCode);
    return { success: true };
  });

export const confirmPickup = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { pickupCode: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.confirmPickup(context.user.id, data.pickupCode, "six_digit_code");
    return { success: true };
  });

// ---------------------------------------------------------------------------
// Admin workspace
// ---------------------------------------------------------------------------

export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<AdminData> => {
    const backend = await loadBackend();
    return backend.getAdminData(context.user.id);
  });

export const importStudents = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator(
    (input: { rows: Array<{ studentId: string; displayName: string; classTag: string }> }) => input,
  )
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    return { imported: backend.importStudents(context.user.id, data.rows) };
  });

export const toggleStudent = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { studentId: string; enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.toggleStudent(context.user.id, data.studentId, data.enabled);
    return { success: true };
  });

export const approveShop = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { shopId: string; approved: boolean }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.approveShop(context.user.id, data.shopId, data.approved);
    return { success: true };
  });

export const saveBreakTime = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { scheduleId: string; startsAt: string; endsAt: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.saveBreakTime(context.user.id, data.scheduleId, data.startsAt, data.endsAt);
    return { success: true };
  });

export const createShop = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { name: string; tagline?: string; imageUrl?: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    return backend.createShop(context.user.id, {
      name: data.name,
      tagline: data.tagline,
      imageUrl: data.imageUrl,
    });
  });

export const setShopActive = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { shopId: string; active: boolean }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.setShopActive(context.user.id, { shopId: data.shopId, active: data.active });
    return { success: true };
  });

export const setShopPassword = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { shopId: string; password: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.setShopPassword(context.user.id, {
      shopId: data.shopId,
      password: data.password,
    });
    return { success: true };
  });

export const resetShopPassword = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { shopId: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.resetShopPassword(context.user.id, { shopId: data.shopId });
    return { success: true };
  });

export const assignStaff = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { userId: string; role: Role; shopId?: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.assignStaff(context.user.id, {
      targetUserId: data.userId,
      role: data.role,
      shopId: data.shopId,
    });
    return { success: true };
  });

export const saveSetting = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { key: string; value: string }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    backend.saveSetting(context.user.id, data.key, data.value);
    return { success: true };
  });

// ---------------------------------------------------------------------------
// Student profile preferences
// ---------------------------------------------------------------------------

export const toggleFavorite = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { itemId: string; favorite: boolean }) => input)
  .handler(async ({ data, context }) => {
    const backend = await loadBackend();
    const favorite = backend.setFavorite(context.user.id, data.itemId, data.favorite);
    return { success: true, favorite };
  });

export const saveLocale = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .validator((input: { locale: string }) => input)
  .handler(async ({ data, context }) => {
    if (!["fr", "en", "ar"].includes(data.locale)) throw new Error("Unsupported language");
    const backend = await loadBackend();
    backend.saveProfileLocale(context.user.id, data.locale);
    return { success: true };
  });
