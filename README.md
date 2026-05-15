# @moikapy/cf-helpers

Cloudflare Workers/D1 utilities — safe D1 helpers, rate limiting, error classification, SSRF guard.

Built to prevent the D1 footguns that caused production outages. Every function uses `d1.prepare().bind().run()` — never `d1.exec()`.

## Install

```bash
bun add @moikapy/cf-helpers
```

## Modules

### d1-helpers

Safe D1 operations that never use `d1.exec()`.

```ts
import { ensureTable, ensureIndex, tableExists } from "@moikapy/cf-helpers/d1";

await ensureTable(d1, "rate_limits", "ip TEXT NOT NULL, window_start INTEGER NOT NULL");
await ensureIndex(d1, "idx_rate_limits_ip", "rate_limits(ip, window_start)");
const exists = await tableExists(d1, "rate_limits");
```

### rate-limit

D1-backed sliding window rate limiter with per-user/per-IP isolation.

```ts
import { RateLimiter } from "@moikapy/cf-helpers/rate-limit";

const limiter = new RateLimiter(d1, { anonymousLimit: 20, authenticatedLimit: 60 });
await limiter.ensureSchema();
const result = await limiter.check(ip, isAuthenticated, userId);
if (!result.allowed) return new Response("Rate limited", { status: 429 });
```

### error-classifier

Categorize errors for UI display.

```ts
import { classifyError, errorTitle, errorRetryHint } from "@moikapy/cf-helpers/error";

const kind = classifyError("429 Too Many Requests"); // "rate_limit"
errorTitle(kind);  // "Rate Limit"
errorRetryHint(kind); // "Wait a minute and try again."
```

### ssrf-guard

Validate URLs against SSRF attacks.

```ts
import { validateUrl } from "@moikapy/cf-helpers/ssrf";

const result = validateUrl(userProvidedUrl, { allowLocalhost: true });
if (!result.ok) return new Response(result.error, { status: 400 });
```

## ADR-001: Use d1.prepare() over d1.exec()

`d1.exec()` fails with multi-line SQL, can only execute one statement per call, and has unpredictable behavior in production Cloudflare D1. All functions in this package use `d1.prepare().bind().run()` exclusively.