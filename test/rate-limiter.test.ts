import { describe, it, expect, vi, beforeEach } from "vitest";
import { RateLimiter, DEFAULT_CONFIG, type D1Database, type D1PreparedStatement } from "../src/rate-limiter";

// Mock D1 for rate limiter tests
function createMockD1(
  countValue = 0,
): D1Database & { statements: string[] } {
  const statements: string[] = [];

  const mockD1: D1Database = {
    prepare(sql: string) {
      statements.push(sql);
      return {
        bind(..._values: unknown[]) {
          return this;
        },
        first: vi.fn().mockImplementation(() => {
          // Return count for SELECT COUNT queries
          if (sql.includes("COUNT")) {
            return Promise.resolve({ cnt: countValue });
          }
          return Promise.resolve(null);
        }),
        run: vi.fn().mockResolvedValue({ success: true, meta: {} }),
        all: vi.fn().mockResolvedValue({ results: [], success: true }),
      } as unknown as D1PreparedStatement;
    },
  };

  return { ...mockD1, statements };
}

describe("RateLimiter", () => {
  it("has sensible default config", () => {
    expect(DEFAULT_CONFIG.anonymousLimit).toBe(20);
    expect(DEFAULT_CONFIG.authenticatedLimit).toBe(60);
    expect(DEFAULT_CONFIG.windowMs).toBe(60_000);
  });

  it("allows requests under the limit", async () => {
    const d1 = createMockD1(0); // 0 existing requests
    const limiter = new RateLimiter(d1, { anonymousLimit: 5 });
    const result = await limiter.check("1.2.3.4", false);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4); // 5 - 0 - 1
  });

  it("blocks requests over the limit", async () => {
    const d1 = createMockD1(20); // 20 existing requests (at limit)
    const limiter = new RateLimiter(d1);
    const result = await limiter.check("1.2.3.4", false);
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  it("uses higher limit for authenticated users", async () => {
    const d1 = createMockD1(25); // 25 requests
    // Anonymous: blocked (limit 20), Authenticated: allowed (limit 60)
    const limiter = new RateLimiter(d1);
    const anon = await limiter.check("1.2.3.4", false);
    const authed = await limiter.check("1.2.3.4", true, "user-123");
    expect(anon.allowed).toBe(false);
    expect(authed.allowed).toBe(true);
  });

  it("queries by user_id when provided", async () => {
    const d1 = createMockD1(0);
    const limiter = new RateLimiter(d1);
    await limiter.check("1.2.3.4", true, "user-abc");
    // Should use user_id query, not IP query
    const countQuery = d1.statements.find(
      (s) => s.includes("COUNT") && s.includes("user_id"),
    );
    expect(countQuery).toBeDefined();
  });

  it("queries by IP when no user_id", async () => {
    const d1 = createMockD1(0);
    const limiter = new RateLimiter(d1);
    await limiter.check("1.2.3.4", false);
    const countQuery = d1.statements.find(
      (s) => s.includes("COUNT") && s.includes("ip ="),
    );
    expect(countQuery).toBeDefined();
  });

  it("creates schema on first check", async () => {
    const d1 = createMockD1(0);
    const limiter = new RateLimiter(d1);
    await limiter.check("1.2.3.4", false);
    expect(d1.statements).toContainEqual(
      expect.stringContaining("CREATE TABLE IF NOT EXISTS"),
    );
    expect(d1.statements).toContainEqual(
      expect.stringContaining("CREATE INDEX IF NOT EXISTS"),
    );
  });

  it("does not recreate schema on subsequent checks", async () => {
    const d1 = createMockD2(0);
    const limiter = new RateLimiter(d1.d1);
    await limiter.check("1.2.3.4", false);
    const firstCount = d1.createCount;
    await limiter.check("1.2.3.4", false);
    // Should not run CREATE TABLE again
    expect(d1.createCount).toBe(firstCount);
  });
});

// Helper for the "no recreate" test
function createMockD2(countValue: number) {
  let createCount = 0;
  const statements: string[] = [];
  const mockD1: D1Database = {
    prepare(sql: string) {
      statements.push(sql);
      if (sql.includes("CREATE TABLE")) createCount++;
      return {
        bind() {
          return this;
        },
        first: vi.fn().mockImplementation(() => {
          if (sql.includes("COUNT")) return Promise.resolve({ cnt: countValue });
          return Promise.resolve(null);
        }),
        run: vi.fn().mockResolvedValue({ success: true, meta: {} }),
        all: vi.fn().mockResolvedValue({ results: [], success: true }),
      } as unknown as D1PreparedStatement;
    },
  };
  return { d1: mockD1, statements, createCount };
}