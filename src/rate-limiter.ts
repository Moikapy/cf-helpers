/**
 * D1-backed sliding window rate limiter for Cloudflare Workers.
 * Supports per-user and per-IP rate limiting with configurable limits.
 *
 * @module @moikapy/cf-helpers/rate-limit
 */

import type { D1Database } from "./d1-helpers.js";
import { ensureTable, ensureIndex } from "./d1-helpers.js";

export interface RateLimitConfig {
  /** Max requests per window for anonymous users */
  anonymousLimit: number;
  /** Max requests per window for authenticated users */
  authenticatedLimit: number;
  /** Window duration in milliseconds */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // unix ms
}

export const DEFAULT_CONFIG: RateLimitConfig = {
  anonymousLimit: 20,
  authenticatedLimit: 60,
  windowMs: 60_000, // 1 minute
};

/**
 * D1-backed sliding window rate limiter.
 *
 * Uses a simple INSERT + COUNT pattern:
 * 1. Delete expired entries (older than window)
 * 2. Count entries in current window
 * 3. If under limit, insert new entry
 *
 * Table schema: rate_limits(ip TEXT NOT NULL, user_id TEXT, window_start INTEGER NOT NULL)
 *
 * @example
 * ```ts
 * const limiter = new RateLimiter(d1, { anonymousLimit: 20, authenticatedLimit: 60, windowMs: 60000 });
 * await limiter.ensureSchema();
 * const result = await limiter.check("1.2.3.4", false, "user-abc");
 * if (!result.allowed) return new Response("Rate limited", { status: 429 });
 * ```
 */
export class RateLimiter {
  private d1: D1Database;
  private config: RateLimitConfig;
  private schemaReady = false;

  constructor(d1: D1Database, config: Partial<RateLimitConfig> = {}) {
    this.d1 = d1;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Create the rate_limits table and indexes if they don't exist.
   * Must be called before check() — idempotent.
   */
  async ensureSchema(): Promise<void> {
    if (this.schemaReady) return;
    await ensureTable(
      this.d1,
      "rate_limits",
      "ip TEXT NOT NULL, user_id TEXT, window_start INTEGER NOT NULL",
    );
    await ensureIndex(this.d1, "idx_rate_limits_ip", "rate_limits(ip, window_start)");
    await ensureIndex(this.d1, "idx_rate_limits_user", "rate_limits(user_id, window_start)");
    this.schemaReady = true;
  }

  /**
   * Check if a request is allowed under the rate limit.
   *
   * @param ip - Client IP address
   * @param authenticated - Whether the user is authenticated
   * @param userId - Optional user identifier for per-user limiting
   * @returns RateLimitResult with allowed status and remaining count
   */
  async check(
    ip: string,
    authenticated: boolean,
    userId?: string | null,
  ): Promise<RateLimitResult> {
    await this.ensureSchema();

    const now = Date.now();
    const windowStart = now - this.config.windowMs;
    const maxRequests = authenticated
      ? this.config.authenticatedLimit
      : this.config.anonymousLimit;

    // Clean up expired entries
    await this.d1
      .prepare("DELETE FROM rate_limits WHERE window_start < ?1")
      .bind(windowStart)
      .run();

    // Count: prefer user_id for authenticated users, else IP
    const count = userId
      ? await this.d1
          .prepare(
            "SELECT COUNT(*) as cnt FROM rate_limits WHERE user_id = ?1 AND window_start > ?2",
          )
          .bind(userId, windowStart)
          .first<{ cnt: number }>()
      : await this.d1
          .prepare(
            "SELECT COUNT(*) as cnt FROM rate_limits WHERE ip = ?1 AND window_start > ?2",
          )
          .bind(ip, windowStart)
          .first<{ cnt: number }>();

    const currentCount = count?.cnt ?? 0;

    if (currentCount >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: now + this.config.windowMs,
      };
    }

    // Record this request
    await this.d1
      .prepare(
        "INSERT INTO rate_limits (ip, user_id, window_start) VALUES (?1, ?2, ?3)",
      )
      .bind(ip, userId || null, now)
      .run();

    return {
      allowed: true,
      remaining: maxRequests - currentCount - 1,
      resetAt: now + this.config.windowMs,
    };
  }
}