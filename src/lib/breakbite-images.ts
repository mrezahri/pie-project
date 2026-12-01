// Curated food photography used by the storefront.
//
// The catalog keeps a stable image URL per category so a newly created menu
// item gets a real photograph without asking an operator to upload one. An
// item can override it with its own uploaded image URL from the admin panel.
// Sources and licences are recorded in public/images/food/CREDITS.md.

import type { FoodCategory } from "./breakbite-menu";

const BASE = "/images/food";

export const FOOD_IMAGES: Record<FoodCategory, string> = {
  Morning: `${BASE}/morning-msemen.jpg`,
  Sandwich: `${BASE}/sandwich-shawarma.jpg`,
  Hot: `${BASE}/hot-burger.jpg`,
  Soup: `${BASE}/warm-soup.jpg`,
  Salad: `${BASE}/green-salad.jpg`,
  Sweet: `${BASE}/sweet-chebakia.jpg`,
  Drink: `${BASE}/drink-juice.jpg`,
};

export const HERO_IMAGE = `${BASE}/hero-lunch.jpg`;

// Item-specific photos keep priority products visually distinct. Items without
// an override use their shared category photo unless the operator uploaded one.
const ITEM_OVERRIDES: Record<string, string> = {
  "shawarma-01": FOOD_IMAGES.Sandwich,
  "msemen-01": FOOD_IMAGES.Morning,
  "msemen-02": FOOD_IMAGES.Morning,
  "baghrir-01": `${BASE}/menu/baghrir-01.jpg`,
  "harcha-01": `${BASE}/menu/harcha-01.jpg`,
  "croissant-01": `${BASE}/menu/croissant-01.jpg`,
  "pain-choc-01": `${BASE}/menu/pain-choc-01.jpg`,
  "mint-tea-01": `${BASE}/menu/mint-tea-01.jpg`,
  "orange-juice-01": FOOD_IMAGES.Drink,
  "chebakia-01": FOOD_IMAGES.Sweet,
  "lentil-01": `${BASE}/menu/lentil-01.jpg`,
  "harira-01": FOOD_IMAGES.Soup,
};

export function foodImageFor(
  category: string | null | undefined,
  itemId?: string | null,
  imageUrl?: string | null,
): string {
  const uploaded = imageUrl?.trim();
  if (uploaded) return uploaded;
  if (itemId && ITEM_OVERRIDES[itemId]) return ITEM_OVERRIDES[itemId];
  if (category && category in FOOD_IMAGES) return FOOD_IMAGES[category as FoodCategory];
  return HERO_IMAGE;
}

export function foodImageAlt(category: string | null | undefined, name: string): string {
  const label = category ? `${category.toLowerCase()} dish` : "campus food";
  return `${name} — ${label} from a BreakBite partner shop`;
}

const SHOP_IMAGES: Record<string, string> = {
  "dar-msemen": FOOD_IMAGES.Morning,
  "campus-bites": FOOD_IMAGES.Sandwich,
  "casa-grill": FOOD_IMAGES.Hot,
  "green-fork": FOOD_IMAGES.Salad,
  "pause-cafe": FOOD_IMAGES.Drink,
};

export function shopImageFor(shopId: string, imageUrl?: string | null): string {
  const uploaded = imageUrl?.trim();
  if (uploaded) return uploaded;
  return SHOP_IMAGES[shopId] ?? HERO_IMAGE;
}
