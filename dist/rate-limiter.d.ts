/**
 * D1-backed sliding window rate limiter for Cloudflare Workers.
 * Supports per-user and per-IP rate limiting with configurable limits.
 *
 * @module @moikapy/cf-helpers/rate-limit
 */
import type { D1Database } from "./d1-helpers.js";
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
    resetAt: number;
}
export declare const DEFAULT_CONFIG: RateLimitConfig;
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
export declare class RateLimiter {
    private d1;
    private config;
    private schemaReady;
    constructor(d1: D1Database, config?: Partial<RateLimitConfig>);
    /**
     * Create the rate_limits table and indexes if they don't exist.
     * Must be called before check() — idempotent.
     */
    ensureSchema(): Promise<void>;
    /**
     * Check if a request is allowed under the rate limit.
     *
     * @param ip - Client IP address
     * @param authenticated - Whether the user is authenticated
     * @param userId - Optional user identifier for per-user limiting
     * @returns RateLimitResult with allowed status and remaining count
     */
    check(ip: string, authenticated: boolean, userId?: string | null): Promise<RateLimitResult>;
}
