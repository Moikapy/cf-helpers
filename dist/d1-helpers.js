/**
 * D1 database helpers for Cloudflare Workers.
 *
 * ADR-001: Use d1.prepare() over d1.exec() for all D1 operations.
 * d1.exec() fails with multi-line SQL, can only run one statement per call,
 * and has unpredictable behavior in production. Always use prepare().bind().run().
 *
 * @module @moikapy/cf-helpers/d1
 */
/**
 * Execute a D1 statement safely with error classification.
 * Returns the result or null on failure — never throws.
 */
export async function safeRun(stmt) {
    try {
        return await stmt.run();
    }
    catch {
        return null;
    }
}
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
export async function ensureTable(d1, tableName, columns) {
    try {
        const sql = `CREATE TABLE IF NOT EXISTS ${tableName} (${columns})`;
        await d1.prepare(sql).run();
        return true;
    }
    catch {
        // Table likely already exists
        return false;
    }
}
/**
 * Create an index if it doesn't exist, using prepare().run() instead of exec().
 *
 * @example
 * ```ts
 * await ensureIndex(d1, "idx_rate_limits_ip", "rate_limits(ip, window_start)");
 * ```
 */
export async function ensureIndex(d1, indexName, onClause) {
    try {
        const sql = `CREATE INDEX IF NOT EXISTS ${indexName} ON ${onClause}`;
        await d1.prepare(sql).run();
        return true;
    }
    catch {
        // Index likely already exists
        return false;
    }
}
/**
 * Drop a table if it exists (useful for tests).
 */
export async function dropTable(d1, tableName) {
    try {
        await d1.prepare(`DROP TABLE IF EXISTS ${tableName}`).run();
        return true;
    }
    catch {
        return false;
    }
}
/**
 * Check if a table exists in the D1 database.
 */
export async function tableExists(d1, tableName) {
    try {
        const result = await d1
            .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?1")
            .bind(tableName)
            .first();
        return result !== null;
    }
    catch {
        return false;
    }
}
