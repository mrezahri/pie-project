import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  isValidCutoffMinutes,
  isValidHotExtra,
  isValidMenuPrice,
  isValidOrderLineQuantity,
  selectUpcomingBreaksForClass,
} from "@/lib/breakbite-rules";

export type Role = Database["public"]["Enums"]["breakbite_role"];
type ShopStatus = "accepted" | "preparing" | "ready" | "dispatched";

type QueryResult<T> = { data: T | null; error: { message: string } | null };
type QueryBuilder<T> = PromiseLike<QueryResult<T>> & {
  select(columns?: string): QueryBuilder<T>;
  eq(column: string, value: unknown): QueryBuilder<T>;
  order(column: string, options?: { ascending?: boolean }): QueryBuilder<T>;
  limit(count: number): QueryBuilder<T>;
  maybeSingle(): QueryBuilder<T>;
  in(column: string, values: unknown[]): QueryBuilder<T>;
  update(values: Record<string, unknown>): QueryBuilder<T>;
  upsert(values: Record<string, unknown>, options?: { onConflict?: string }): QueryBuilder<T>;
};
type ServerDb = {
  rpc(name: string, args?: Record<string, unknown>): Promise<QueryResult<unknown>>;
  from<T = unknown>(table: string): QueryBuilder<T>;
};
const dbFor = (client: unknown) => client as ServerDb;
const fail = (error: { message: string } | null, fallback: string) => {
  if (error) throw new Error(error.message || fallback);
};

export type MenuItemData = {
  id: string;
  shop_id: string;
  name: string;
  name_fr: string;
  name_ar: string;
  category: string;
  price: number;
  emoji: string;
  tags: string[];
  hot_extra: number;
  heatable: boolean;
  active: boolean;
  halal: boolean;
};
export type ShopData = { id: string; name: string; cutoff_minutes: number };
export type InventoryData = { item_id: string; break_id: string; stock: number };
export type BreakData = {
  id: string;
  group_id: string;
  starts_at: string;
  ends_at: string;
  label: string;
  active: boolean;
};
export type MenuData = {
  items: MenuItemData[];
  shops: ShopData[];
  inventory: InventoryData[];
  breaks: BreakData[];
};
export type AccountData = {
  userId: string;
  profile: {
    display_name: string | null;
    class_tag: string | null;
    phone: string | null;
    shop_id: string | null;
    student_id: string | null;
  } | null;
  roles: Role[];
};
export type MyOrderData = {
  id: string;
  break_id: string;
  pickup_code: string;
  status: string;
  total: number;
  created_at: string;
  break: { id: string; label: string; starts_at: string } | null;
  items: Array<{
    order_id: string;
    item_id: string;
    shop_id: string;
    quantity: number;
    hot: boolean;
    unit_price: number;
  }>;
};
export type ShopQueueData = {
  suborder_id: string;
  order_id: string;
  pickup_code: string;
  order_status: string;
  suborder_status: string;
  student_name: string;
  class_tag: string;
  break_label: string | null;
  items: Array<{ name: string; quantity: number; hot: boolean; unitPrice: number }>;
  total: number;
};
export type PickupQueueData = {
  order_id: string;
  pickup_code: string;
  status: string;
  student_name: string;
  class_tag: string;
  break_label: string | null;
  items: Array<{ name: string; quantity: number; shop: string }>;
  total: number;
};
export type AdminData = {
  shops: Array<{
    id: string;
    name: string;
    active: boolean;
    halal_approved: boolean;
    contract_approved: boolean;
    cutoff_minutes: number;
  }>;
  students: Array<{
    student_id: string;
    display_name: string | null;
    class_tag: string | null;
    enabled: boolean;
  }>;
  schedules: Array<{
    id: string;
    group_id: string;
    weekday: number;
    starts_at: string;
    ends_at: string;
    label: string;
    active: boolean;
  }>;
  breaks: BreakData[];
  accounts: Array<{
    id: string;
    display_name: string | null;
    class_tag: string | null;
    student_id: string | null;
    shop_id: string | null;
    roles: Role[];
  }>;
};

export const getMenu = createServerFn({ method: "GET" }).handler(async (): Promise<MenuData> => {
  const { supabase } = await import("@/integrations/supabase/client");
  const db = dbFor(supabase);
  const [menuResult, shopsResult, stockResult, breaksResult] = await Promise.all([
    db
      .from<MenuItemData[]>("menu_items")
      .select(
        "id,shop_id,name,name_fr,name_ar,category,price,emoji,tags,hot_extra,heatable,active,halal",
      )
      .eq("active", true)
      .eq("halal", true)
      .order("category")
      .order("name"),
    db
      .from<ShopData[]>("shops")
      .select("id,name,cutoff_minutes")
      .eq("active", true)
      .eq("halal_approved", true)
      .eq("contract_approved", true)
      .order("name"),
    db.from<InventoryData[]>("inventory").select("item_id,break_id,stock"),
    db
      .from<BreakData[]>("upcoming_breaks")
      .select("id,group_id,starts_at,ends_at,label,active")
      .eq("active", true)
      .order("starts_at"),
  ]);
  fail(menuResult.error, "Menu unavailable");
  fail(shopsResult.error, "Shops unavailable");
  return {
    items: menuResult.data ?? [],
    shops: shopsResult.data ?? [],
    inventory: stockResult.data ?? [],
    breaks: breaksResult.data ?? [],
  };
});

export const getStudentBreaks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BreakData[]> => {
    const db = dbFor(context.supabase);
    const [profile, groups, breaks] = await Promise.all([
      db
        .from<{ class_tag: string | null }>("profiles")
        .select("class_tag")
        .eq("id", context.userId)
        .maybeSingle(),
      db
        .from<Array<{ id: string; name: string }>>("class_groups")
        .select("id,name")
        .eq("active", true),
      db
        .from<BreakData[]>("upcoming_breaks")
        .select("id,group_id,starts_at,ends_at,label,active")
        .eq("active", true)
        .order("starts_at"),
    ]);
    fail(profile.error, "Could not load your class");
    fail(groups.error, "Could not load class groups");
    fail(breaks.error, "Could not load your breaks");

    return selectUpcomingBreaksForClass(
      groups.data ?? [],
      breaks.data ?? [],
      profile.data?.class_tag ?? null,
      Date.now(),
    );
  });

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AccountData> => {
    const db = dbFor(context.supabase);
    const [profileResult, rolesResult] = await Promise.all([
      db
        .from<AccountData["profile"]>("profiles")
        .select("display_name,class_tag,phone,shop_id,student_id")
        .eq("id", context.userId)
        .maybeSingle(),
      db.from<Array<{ role: Role }>>("user_roles").select("role").eq("user_id", context.userId),
    ]);
    fail(profileResult.error, "Could not load your account");
    fail(rolesResult.error, "Could not load account permissions");
    return {
      userId: context.userId,
      profile: profileResult.data,
      roles: (rolesResult.data ?? []).map((row) => row.role),
    };
  });

export const claimStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { studentId: string; name: string; classTag: string; phone: string }) => input)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("claim_student_account", {
      p_student_id: data.studentId,
      p_display_name: data.name,
      p_class_tag: data.classTag,
      ...(data.phone ? { p_phone: data.phone } : {}),
    });
    fail(result.error, "Could not link this student account");
    return { success: true };
  });

export const placeOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      breakId: string;
      items: Array<{ itemId: string; quantity: number; hot: boolean }>;
      idempotencyKey: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    if (!data.items.length || data.items.some((item) => !isValidOrderLineQuantity(item.quantity)))
      throw new Error("Each order line must contain 1–10 items");
    const items: Json[] = data.items.map((item) => ({
      item_id: item.itemId,
      quantity: item.quantity,
      hot: item.hot,
    }));
    const result = await context.supabase.rpc("create_order", {
      p_break_id: data.breakId,
      p_items: items as Json,
      p_idempotency_key: data.idempotencyKey,
    });
    fail(result.error, "Could not place this order");
    return result.data as { id: string; pickup_code: string; status: string; total: number };
  });

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyOrderData[]> => {
    const db = dbFor(context.supabase);
    const orderResult = await db
      .from<Array<Omit<MyOrderData, "break" | "items">>>("orders")
      .select("id,break_id,pickup_code,status,total,created_at")
      .eq("student_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    fail(orderResult.error, "Could not load your orders");
    const orders = orderResult.data ?? [];
    if (!orders.length) return [];
    const ids = orders.map((order) => order.id);
    const [itemsResult, breakResult] = await Promise.all([
      db
        .from<MyOrderData["items"]>("order_items")
        .select("order_id,item_id,shop_id,quantity,hot,unit_price")
        .in("order_id", ids),
      db
        .from<Array<{ id: string; label: string; starts_at: string }>>("upcoming_breaks")
        .select("id,label,starts_at")
        .in(
          "id",
          orders.map((order) => order.break_id),
        ),
    ]);
    fail(itemsResult.error, "Could not load order items");
    fail(breakResult.error, "Could not load your breaks");
    const breakMap = new Map((breakResult.data ?? []).map((br) => [br.id, br]));
    return orders.map((order) => ({
      ...order,
      break: breakMap.get(order.break_id) ?? null,
      items: (itemsResult.data ?? []).filter((line) => line.order_id === order.id),
    }));
  });

export const cancelMyOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { orderId: string }) => input)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("cancel_order", { p_order_id: data.orderId });
    fail(result.error, "Could not cancel this order");
    return { success: true };
  });

export const getShopQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input: { shopId?: string }) => input)
  .handler(
    async ({
      data,
      context,
    }): Promise<{ shops: ShopData[]; selectedShop: ShopData | null; orders: ShopQueueData[] }> => {
      const db = dbFor(context.supabase);
      const [account, roles, shops] = await Promise.all([
        db
          .from<{ shop_id: string | null }>("profiles")
          .select("shop_id")
          .eq("id", context.userId)
          .maybeSingle(),
        db.from<Array<{ role: Role }>>("user_roles").select("role").eq("user_id", context.userId),
        db.from<ShopData[]>("shops").select("id,name,cutoff_minutes").order("name"),
      ]);
      fail(account.error, "Could not load your shop");
      fail(roles.error, "Could not load permissions");
      fail(shops.error, "Could not load shops");
      const isAdmin = (roles.data ?? []).some((row) => row.role === "admin");
      const isShop = (roles.data ?? []).some((row) => row.role === "shop");
      if (!isAdmin && !isShop) throw new Error("Shop access required");
      const shopId = isAdmin ? data.shopId : (account.data?.shop_id ?? undefined);
      const accessible = (shops.data ?? []).filter(
        (shop) => (isAdmin || shop.id === account.data?.shop_id) && (!shopId || shop.id === shopId),
      );
      if (!accessible.length) return { shops: [], selectedShop: null, orders: [] };
      const selectedShop = accessible[0] ?? null;
      if (!selectedShop) return { shops: accessible, selectedShop: null, orders: [] };
      const queue = await db.rpc("shop_order_queue", { p_shop_id: selectedShop.id });
      fail(queue.error, "Could not load shop orders");
      return { shops: accessible, selectedShop, orders: (queue.data ?? []) as ShopQueueData[] };
    },
  );

export const updateShopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { suborderId: string; status: ShopStatus }) => input)
  .handler(async ({ data, context }) => {
    if (data.status === "ready") {
      const db = dbFor(context.supabase);
      const roles = await db
        .from<Array<{ role: Role }>>("user_roles")
        .select("role")
        .eq("user_id", context.userId);
      const profile = await db
        .from<{ shop_id: string | null }>("profiles")
        .select("shop_id")
        .eq("id", context.userId)
        .maybeSingle();
      fail(roles.error, "Could not check shop access");
      fail(profile.error, "Could not check shop assignment");
      const authorized = (roles.data ?? []).some(
        (row) => row.role === "admin" || row.role === "shop",
      );
      if (
        !authorized ||
        (!(roles.data ?? []).some((row) => row.role === "admin") && !profile.data?.shop_id)
      )
        throw new Error("Shop access required");
    }
    const result = await context.supabase.rpc("update_shop_order", {
      p_id: data.suborderId,
      p_status: data.status,
    });
    fail(result.error, "Could not update this order");
    return { success: true };
  });

export const saveMenuItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { itemId: string; price: number }) => input)
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const account = await db
      .from<{ shop_id: string | null }>("profiles")
      .select("shop_id")
      .eq("id", context.userId)
      .maybeSingle();
    if (admin.error || account.error) throw new Error("Could not check shop access");
    const membership = account.data?.shop_id
      ? await db.rpc("is_shop_member", { _shop_id: account.data.shop_id })
      : null;
    if (membership?.error) throw new Error("Could not check shop assignment");
    const allowedShop = Boolean(membership?.data);
    if (!admin.data && !allowedShop) throw new Error("Shop access required");
    if (!isValidMenuPrice(data.price)) throw new Error("Price must be between 0 and 20 MAD");
    const item = await db
      .from<{ shop_id: string; heatable: boolean; hot_extra: number }>("menu_items")
      .select("shop_id,heatable,hot_extra")
      .eq("id", data.itemId)
      .maybeSingle();
    fail(item.error, "Could not check the heated price");
    if (!item.data) throw new Error("Menu item unavailable");
    if (!admin.data && item.data.shop_id !== account.data?.shop_id)
      throw new Error("You can only edit products from your shop");
    if (item.data?.heatable && !isValidHotExtra(Number(item.data.hot_extra)))
      throw new Error("Heated price extra must be between 2 and 5 MAD");
    if (item.data?.heatable && data.price + Number(item.data.hot_extra) > 20)
      throw new Error("Heated item total cannot exceed 20 MAD");
    const result = await db.from("menu_items").update({ price: data.price }).eq("id", data.itemId);
    fail(result.error, "Could not save this price");
    return { success: true };
  });

export const createMenuItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      shopId: string;
      name: string;
      nameFr: string;
      nameAr: string;
      category: string;
      price: number;
      emoji: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin.error || !admin.data) throw new Error("Admin access required");
    const { name, nameFr, nameAr, category, price, emoji, shopId } = data;
    if (![name, nameFr, nameAr].every((value) => value.trim().length > 0 && value.length <= 80))
      throw new Error("Enter product names in English, French, and Arabic (max 80 characters)");
    if (!/^[\p{L}\p{N} _-]{2,40}$/u.test(category)) throw new Error("Invalid category");
    if (!isValidMenuPrice(price)) throw new Error("Price must be between 0 and 20 MAD");
    const shop = await db.from<{ id: string }>("shops").select("id").eq("id", shopId).maybeSingle();
    fail(shop.error, "Could not verify the partner shop");
    if (!shop.data) throw new Error("Choose a valid partner shop");
    const result = await db.from("menu_items").upsert({
      id: `item-${crypto.randomUUID()}`,
      shop_id: shopId,
      name: name.trim(),
      name_fr: nameFr.trim(),
      name_ar: nameAr.trim(),
      category,
      price,
      emoji: emoji.trim().slice(0, 8) || "🍽️",
      tags: [],
      hot_extra: 0,
      heatable: false,
      active: true,
      halal: true,
    });
    fail(result.error, "Could not create this product");
    return { success: true };
  });

export const setMenuItemActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { itemId: string; active: boolean }) => input)
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin.error || !admin.data) throw new Error("Admin access required");
    const result = await db
      .from("menu_items")
      .update({ active: data.active })
      .eq("id", data.itemId);
    fail(result.error, "Could not update this product");
    return { success: true };
  });

export const saveItemStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { itemId: string; breakId: string; stock: number }) => input)
  .handler(async ({ data, context }) => {
    if (!Number.isInteger(data.stock) || data.stock < 0 || data.stock > 500)
      throw new Error("Stock must be between 0 and 500");
    const db = dbFor(context.supabase);
    const [admin, account, item] = await Promise.all([
      db.rpc("has_role", { _user_id: context.userId, _role: "admin" }),
      db
        .from<{ shop_id: string | null }>("profiles")
        .select("shop_id")
        .eq("id", context.userId)
        .maybeSingle(),
      db
        .from<{ shop_id: string }>("menu_items")
        .select("shop_id")
        .eq("id", data.itemId)
        .maybeSingle(),
    ]);
    if (admin.error || account.error || item.error) throw new Error("Could not check shop access");
    const member = item.data
      ? await db.rpc("is_shop_member", { _shop_id: item.data.shop_id })
      : { data: false, error: null };
    if (member.error || (!admin.data && !member.data)) throw new Error("Shop access required");
    if (!item.data) throw new Error("Menu item unavailable");
    const result = await db
      .from("inventory")
      .upsert(
        { item_id: data.itemId, break_id: data.breakId, stock: data.stock },
        { onConflict: "item_id,break_id" },
      );
    fail(result.error, "Could not save stock");
    return { success: true };
  });

export const saveShopCutoff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { shopId: string; cutoffMinutes: number }) => input)
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin.error || !admin.data) throw new Error("Admin access required");
    if (!isValidCutoffMinutes(data.cutoffMinutes))
      throw new Error("Order cutoff must be between 10 and 30 minutes");
    const result = await db
      .from("shops")
      .update({ cutoff_minutes: data.cutoffMinutes })
      .eq("id", data.shopId);
    fail(result.error, "Could not save this order cutoff");
    return { success: true };
  });

export const getPickupQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PickupQueueData[]> => {
    const result = await context.supabase.rpc("pickup_queue");
    fail(result.error, "Could not load the pickup line");
    return (result.data ?? []) as unknown as PickupQueueData[];
  });

export const markOrderAtStand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { pickupCode: string }) => input)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("mark_order_at_stand", { p_code: data.pickupCode });
    fail(result.error, "Could not check in this order");
    return { success: true };
  });

export const confirmPickup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { pickupCode: string }) => input)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("confirm_pickup", {
      p_code: data.pickupCode,
      p_method: "six_digit_code",
    });
    fail(result.error, "Could not verify this pickup");
    return { success: true };
  });

export const getAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminData> => {
    const db = dbFor(context.supabase);
    const check = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (check.error || !check.data) throw new Error("Admin access required");
    const [shops, students, schedules, breaks, profiles, roles] = await Promise.all([
      db
        .from<AdminData["shops"]>("shops")
        .select("id,name,active,halal_approved,contract_approved,cutoff_minutes")
        .order("name"),
      db
        .from<AdminData["students"]>("student_allowlist")
        .select("student_id,display_name,class_tag,enabled")
        .order("student_id")
        .limit(100),
      db
        .from<AdminData["schedules"]>("schedules")
        .select("id,group_id,weekday,starts_at,ends_at,label,active")
        .order("weekday")
        .order("starts_at"),
      db
        .from<AdminData["breaks"]>("upcoming_breaks")
        .select("id,group_id,starts_at,ends_at,label,active")
        .order("starts_at")
        .limit(50),
      db
        .from<
          Array<{
            id: string;
            display_name: string | null;
            class_tag: string | null;
            student_id: string | null;
            shop_id: string | null;
          }>
        >("profiles")
        .select("id,display_name,class_tag,student_id,shop_id")
        .order("display_name")
        .limit(100),
      db.from<Array<{ user_id: string; role: Role }>>("user_roles").select("user_id,role"),
    ]);
    fail(shops.error, "Could not load partners");
    fail(students.error, "Could not load students");
    fail(schedules.error, "Could not load schedule");
    fail(breaks.error, "Could not load breaks");
    fail(profiles.error, "Could not load accounts");
    fail(roles.error, "Could not load permissions");
    const accountRoles = new Map<string, Role[]>();
    for (const row of roles.data ?? [])
      accountRoles.set(row.user_id, [...(accountRoles.get(row.user_id) ?? []), row.role]);
    return {
      shops: shops.data ?? [],
      students: students.data ?? [],
      schedules: schedules.data ?? [],
      breaks: breaks.data ?? [],
      accounts: (profiles.data ?? []).map((profile) => ({
        ...profile,
        roles: accountRoles.get(profile.id) ?? [],
      })),
    };
  });

export const importStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: { rows: Array<{ studentId: string; displayName: string; classTag: string }> }) => input,
  )
  .handler(async ({ data, context }) => {
    const parsed: Json[] = data.rows.map((row) => ({
      studentId: row.studentId,
      displayName: row.displayName,
      classTag: row.classTag,
    }));
    const result = await context.supabase.rpc("admin_import_students", { p_rows: parsed as Json });
    fail(result.error, "Could not import student IDs");
    return { imported: result.data ?? 0 };
  });

export const toggleStudent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { studentId: string; enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin.error || !admin.data) throw new Error("Admin access required");
    const result = await db
      .from("student_allowlist")
      .update({ enabled: data.enabled })
      .eq("student_id", data.studentId);
    fail(result.error, "Could not update student access");
    return { success: true };
  });

export const approveShop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { shopId: string; approved: boolean }) => input)
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin.error || !admin.data) throw new Error("Admin access required");
    const result = await db
      .from("shops")
      .update({ halal_approved: data.approved, contract_approved: data.approved })
      .eq("id", data.shopId);
    fail(result.error, "Could not update partner approval");
    return { success: true };
  });

export const saveBreakTime = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { scheduleId: string; startsAt: string; endsAt: string }) => input)
  .handler(async ({ data, context }) => {
    const db = dbFor(context.supabase);
    const admin = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (admin.error || !admin.data) throw new Error("Admin access required");
    const result = await db
      .from("schedules")
      .update({ starts_at: data.startsAt, ends_at: data.endsAt })
      .eq("id", data.scheduleId);
    fail(result.error, "Could not save this break time");
    return { success: true };
  });

export const assignStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { userId: string; role: Role; shopId?: string }) => input)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("admin_assign_role", {
      p_user_id: data.userId,
      p_role: data.role,
      ...(data.shopId ? { p_shop_id: data.shopId } : {}),
    });
    fail(result.error, "Could not assign this role");
    return { success: true };
  });
