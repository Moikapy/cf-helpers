/**
 * Error classification for Cloudflare Workers API routes.
 * Categorizes errors by type for appropriate UI display and retry logic.
 *
 * @module @moikapy/cf-helpers/error
 */
/** Error categories determining UI style and retry behavior */
export type ErrorKind = "rate_limit" | "network" | "auth" | "general";
/**
 * Classify an error message into an error kind.
 * Case-insensitive keyword matching.
 *
 * @example
 * ```ts
 * const kind = classifyError("429 Too Many Requests"); // "rate_limit"
 * const kind = classifyError("Connection interrupted"); // "network"
 * ```
 */
export declare function classifyError(message: string): ErrorKind;
/**
 * Get a human-readable title for an error kind.
 */
export declare function errorTitle(kind: ErrorKind): string;
/**
 * Get a suggested retry action for an error kind.
 */
export declare function errorRetryHint(kind: ErrorKind): string;
