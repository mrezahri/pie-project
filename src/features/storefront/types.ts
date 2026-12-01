// Types shared across the storefront controller and its view components.

import type { FoodCategory, FoodTag, MenuItem } from "@/lib/breakbite-menu";

export type CartLine = { item: MenuItem; quantity: number; hot: boolean };

export type DatabaseMenuItem = {
  id: string;
  name: string;
  name_fr: string;
  name_ar: string;
  category: FoodCategory;
  price: number;
  emoji: string;
  tags: FoodTag[];
  shop_id: string;
  hot_extra: number;
  heatable: boolean;
  active: boolean;
  halal: boolean;
  image_url: string | null;
  description: string | null;
  description_fr: string | null;
  description_ar: string | null;
};

export type BreakRow = {
  id: string;
  group_id: string;
  starts_at: string;
  ends_at: string;
  label: string;
  active: boolean;
};

export type ShopQueueRow = {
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
