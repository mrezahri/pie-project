export const MAX_MENU_PRICE_MAD = 20;
export const MIN_HOT_EXTRA_MAD = 2;
export const MAX_HOT_EXTRA_MAD = 5;
export const MAX_ORDER_LINE_QUANTITY = 10;
export const MIN_CUTOFF_MINUTES = 10;
export const MAX_CUTOFF_MINUTES = 30;

export function isValidMenuPrice(price: number): boolean {
  return Number.isFinite(price) && price >= 0 && price <= MAX_MENU_PRICE_MAD;
}

export function isValidHotExtra(extra: number): boolean {
  return Number.isFinite(extra) && extra >= MIN_HOT_EXTRA_MAD && extra <= MAX_HOT_EXTRA_MAD;
}

export function isValidOrderLineQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_ORDER_LINE_QUANTITY;
}

export function isValidCutoffMinutes(minutes: number): boolean {
  return (
    Number.isInteger(minutes) && minutes >= MIN_CUTOFF_MINUTES && minutes <= MAX_CUTOFF_MINUTES
  );
}

export function selectUpcomingBreaksForClass<T extends { group_id: string; ends_at: string }>(
  groups: Array<{ id: string; name: string }>,
  breaks: T[],
  classTag: string | null,
  now: number,
): T[] {
  const eligibleBreaks = breaks.filter((entry) => Date.parse(entry.ends_at) > now);
  const classGroup = groups.find(
    (group) => group.name.trim().toLowerCase() === classTag?.trim().toLowerCase(),
  );
  const classBreaks = classGroup
    ? eligibleBreaks.filter((entry) => entry.group_id === classGroup.id)
    : [];
  if (classBreaks.length) return classBreaks;

  const fallback = groups.find((group) => group.name.trim().toLowerCase() === "all students");
  return fallback ? eligibleBreaks.filter((entry) => entry.group_id === fallback.id) : [];
}
