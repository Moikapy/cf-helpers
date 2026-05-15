/**
 * SSRF (Server-Side Request Forgery) protection for Cloudflare Workers.
 * Validates URLs and hostnames to prevent internal network access.
 *
 * @module @moikapy/cf-helpers/ssrf
 */
export interface SSRFResult {
    ok: boolean;
    error?: string;
    url?: string;
}
/**
 * Validate a URL for SSRF safety.
 * Blocks private IPs, internal hostnames, and non-HTTP protocols.
 *
 * @param url - The URL string to validate
 * @param options - Optional allowlist for local development
 * @returns SSRFResult with ok/error and sanitized URL
 *
 * @example
 * ```ts
 * const result = validateUrl("https://api.example.com/endpoint");
 * if (!result.ok) return new Response(result.error, { status: 400 });
 * const safeUrl = result.url;
 * ```
 */
export declare function validateUrl(url: string, options?: {
    allowLocalhost?: boolean;
}): SSRFResult;
