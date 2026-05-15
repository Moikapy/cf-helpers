/**
 * Error classification for Cloudflare Workers API routes.
 * Categorizes errors by type for appropriate UI display and retry logic.
 *
 * @module @moikapy/cf-helpers/error
 */

/** Error categories determining UI style and retry behavior */
export type ErrorKind = "rate_limit" | "network" | "auth" | "general";

/** Keywords for each error category */
const RATE_LIMIT_KEYWORDS = [
  "rate limit",
  "429",
  "free-models-per-min",
  "too many requests",
  "quota exceeded",
  "capacity",
];

const NETWORK_KEYWORDS = [
  "network",
  "fetch",
  "connection",
  "interrupted",
  "timeout",
  "body stream already read",
  "econnreset",
  "econnrefused",
];

const AUTH_KEYWORDS = [
  "no api key",
  "sign in",
  "unauthorized",
  "401",
  "invalid api key",
  "authentication",
  "forbidden",
  "403",
];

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
export function classifyError(message: string): ErrorKind {
  const lower = message.toLowerCase();

  for (const keyword of RATE_LIMIT_KEYWORDS) {
    if (lower.includes(keyword)) return "rate_limit";
  }
  for (const keyword of NETWORK_KEYWORDS) {
    if (lower.includes(keyword)) return "network";
  }
  for (const keyword of AUTH_KEYWORDS) {
    if (lower.includes(keyword)) return "auth";
  }

  return "general";
}

/**
 * Get a human-readable title for an error kind.
 */
export function errorTitle(kind: ErrorKind): string {
  switch (kind) {
    case "rate_limit":
      return "Rate Limit";
    case "network":
      return "Connection Error";
    case "auth":
      return "Authentication Required";
    case "general":
      return "Error";
  }
}

/**
 * Get a suggested retry action for an error kind.
 */
export function errorRetryHint(kind: ErrorKind): string {
  switch (kind) {
    case "rate_limit":
      return "Wait a minute and try again.";
    case "network":
      return "Check your connection and retry.";
    case "auth":
      return "Sign in or add an API key in Settings.";
    case "general":
      return "Try again or start a new chat.";
  }
}