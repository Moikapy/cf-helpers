/**
 * SSRF (Server-Side Request Forgery) protection for Cloudflare Workers.
 * Validates URLs and hostnames to prevent internal network access.
 *
 * @module @moikapy/cf-helpers/ssrf
 */
/** Hostnames that are always blocked */
const BLOCKED_TLDS = [".local", ".internal", ".localhost"];
/** Private IP ranges (RFC 1918 + loopback + link-local) */
function isPrivateIP(hostname) {
    // IPv4 check
    if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
        const parts = hostname.split(".").map(Number);
        if (parts.length !== 4 || parts.some(isNaN))
            return true;
        const [a, b] = parts;
        // 0.x.x.x, 10.x.x.x, 127.x.x.x
        if (a === 0 || a === 10 || a === 127)
            return true;
        // 169.254.x.x (link-local)
        if (a === 169 && b === 254)
            return true;
        // 172.16-31.x.x
        if (a === 172 && b >= 16 && b <= 31)
            return true;
        // 192.168.x.x
        if (a === 192 && b === 168)
            return true;
        // Multicast/reserved
        if (a >= 224)
            return true;
        return false;
    }
    // IPv6 loopback
    if (hostname === "::1" || hostname === "[::1]")
        return true;
    return false;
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
export function validateUrl(url, options = {}) {
    let parsed;
    try {
        parsed = new URL(url);
    }
    catch {
        return { ok: false, error: "Invalid URL format" };
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { ok: false, error: "Only HTTPS and HTTP protocols are allowed" };
    }
    const hostname = parsed.hostname;
    // Localhost check
    if (hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname === "::1") {
        if (!options.allowLocalhost) {
            return { ok: false, error: "Private/local addresses are not allowed" };
        }
    }
    else {
        // Private IP check
        if (isPrivateIP(hostname)) {
            return { ok: false, error: "Private IP addresses are not allowed" };
        }
        // Blocked TLDs
        for (const tld of BLOCKED_TLDS) {
            if (hostname.endsWith(tld)) {
                return {
                    ok: false,
                    error: "Private hostnames are not allowed",
                };
            }
        }
    }
    return {
        ok: true,
        url: parsed.toString().replace(/\/+$/, ""),
    };
}
