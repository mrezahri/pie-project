import { describe, expect, it } from "vitest";

import {
  isValidCutoffMinutes,
  isValidHotExtra,
  isValidMenuPrice,
  isValidOrderLineQuantity,
  selectUpcomingBreaksForClass,
} from "@/lib/breakbite-rules";

describe("BreakBite ordering limits", () => {
  it("allows item prices through 20 MAD and rejects higher prices", () => {
    expect(isValidMenuPrice(20)).toBe(true);
    expect(isValidMenuPrice(20.01)).toBe(false);
  });

  it("allows a hot-service extra from 2 to 5 MAD", () => {
    expect(isValidHotExtra(2)).toBe(true);
    expect(isValidHotExtra(5)).toBe(true);
    expect(isValidHotExtra(1.99)).toBe(false);
    expect(isValidHotExtra(5.01)).toBe(false);
  });

  it("allows 1 to 10 units on an order line", () => {
    expect(isValidOrderLineQuantity(1)).toBe(true);
    expect(isValidOrderLineQuantity(10)).toBe(true);
    expect(isValidOrderLineQuantity(0)).toBe(false);
    expect(isValidOrderLineQuantity(11)).toBe(false);
    expect(isValidOrderLineQuantity(1.5)).toBe(false);
  });

  it("allows order cutoffs from 10 through 30 whole minutes", () => {
    expect(isValidCutoffMinutes(10)).toBe(true);
    expect(isValidCutoffMinutes(30)).toBe(true);
    expect(isValidCutoffMinutes(9)).toBe(false);
    expect(isValidCutoffMinutes(31)).toBe(false);
    expect(isValidCutoffMinutes(15.5)).toBe(false);
  });

  it("uses a student's class break and falls back only when none are upcoming", () => {
    const groups = [
      { id: "all", name: "All students" },
      { id: "class-a", name: "TSDI-101" },
    ];
    const breaks = [
      { id: "a-next", group_id: "class-a", ends_at: "2026-11-06T11:00:00Z" },
      { id: "a-ended", group_id: "class-a", ends_at: "2026-11-06T08:00:00Z" },
      { id: "all-next", group_id: "all", ends_at: "2026-11-06T12:00:00Z" },
    ];
    const now = Date.parse("2026-11-06T09:00:00Z");

    expect(
      selectUpcomingBreaksForClass(groups, breaks, "tsdi-101", now).map((entry) => entry.id),
    ).toEqual(["a-next"]);
    expect(
      selectUpcomingBreaksForClass(groups, breaks, "unlisted-class", now).map((entry) => entry.id),
    ).toEqual(["all-next"]);
    expect(
      selectUpcomingBreaksForClass(
        groups,
        breaks,
        "TSDI-101",
        Date.parse("2026-11-06T11:00:00Z"),
      ).map((entry) => entry.id),
    ).toEqual(["all-next"]);
  });
});
