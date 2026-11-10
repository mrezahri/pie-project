// Shared data contracts between the backend operations and the app's server
// functions. The shapes mirror what the frontend already consumes.

import type { Role } from "./db";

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

export type OrderReceipt = {
  id: string;
  pickup_code: string;
  status: string;
  total: number;
};
