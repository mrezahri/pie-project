import { describe, expect, it } from "vitest";

import { createRateLimiter } from "@/server/rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the budget and then blocks", () => {
    const limiter = createRateLimiter(3, 60_000);
    limiter.consume("a");
    limiter.consume("a");
    limiter.consume("a");
    expect(() => limiter.consume("a")).toThrowError(/Too many attempts/);
  });

  it("keeps separate budgets per key", () => {
    const limiter = createRateLimiter(2, 60_000);
    limiter.consume("a");
    limiter.consume("a");
    expect(() => limiter.consume("a")).toThrow();
    // A different account is unaffected by another account's failures.
    expect(() => limiter.consume("b")).not.toThrow();
  });

  it("resets a key after a success", () => {
    const limiter = createRateLimiter(2, 60_000);
    limiter.consume("a");
    limiter.consume("a");
    limiter.reset("a");
    expect(() => limiter.consume("a")).not.toThrow();
  });

  it("frees the budget once the window elapses", () => {
    const limiter = createRateLimiter(1, 1_000);
    limiter.consume("a", 0);
    expect(() => limiter.consume("a", 500)).toThrow();
    expect(() => limiter.consume("a", 1_001)).not.toThrow();
  });
});
