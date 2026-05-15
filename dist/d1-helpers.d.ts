/**
 * D1 database helpers for Cloudflare Workers.
 *
 * ADR-001: Use d1.prepare() over d1.exec() for all D1 operations.
 * d1.exec() fails with multi-line SQL, can only run one statement per call,
 * and has unpredictable behavior in production. Always use prepare().bind().run().
 *
 * @module @moikapy/cf-helpers/d1
 */
/** Minimal D1 interface — avoids importing Cloudflare types */
export interface D1Database {
    prepare(sql: string): D1PreparedStatement;
}
export interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement;
    first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
    run(): Promise<D1Result>;
    all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}
export interface D1Result<T = Record<string, unknown>> {
    results?: T[];
    success: boolean;
    meta?: {
        changes?: number;
        last_row_id?: number;
    };
}
/**
 * Execute a D1 statement safely with error classification.
 * Returns the result or null on failure — never throws.
 */
export declare function safeRun(stmt: D1PreparedStatement): Promise<D1Result | null>;
/**
 * Create a table if it doesn't exist, using prepare().run() instead of exec().
 *
 * IMPORTANT: SQL must be a single-line string. D1 cannot parse multi-line
 * template literals with newlines/indentation — this is the bug that caused
 * the "incomplete input: SQLITE_ERROR" production outage.
 *
 * @example
 * ```ts
 * await ensureTable(d1, "rate_limits", "ip TEXT NOT NULL, window_start INTEGER NOT NULL");
 * ```
 */
export declare function ensureTable(d1: D1Database, tableName: string, columns: string): Promise<boolean>;
/**
 * Create an index if it doesn't exist, using prepare().run() instead of exec().
 *
 * @example
 * ```ts
 * await ensureIndex(d1, "idx_rate_limits_ip", "rate_limits(ip, window_start)");
 * ```
 */
export declare function ensureIndex(d1: D1Database, indexName: string, onClause: string): Promise<boolean>;
/**
 * Drop a table if it exists (useful for tests).
 */
export declare function dropTable(d1: D1Database, tableName: string): Promise<boolean>;
/**
 * Check if a table exists in the D1 database.
 */
export declare function tableExists(d1: D1Database, tableName: string): Promise<boolean>;
