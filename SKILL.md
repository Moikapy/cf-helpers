# @moikapy/cf-helpers

Cloudflare Workers/D1 utilities extracted from production outage learnings.

## When to use
- Building Cloudflare Workers with D1 databases
- Adding rate limiting to API routes
- Validating user-provided URLs against SSRF
- Classifying errors from OpenRouter/API calls

## Key rules
- NEVER use `d1.exec()` in application code (ADR-001)
- Always use `d1.prepare().bind().run()` for D1 operations
- SQL strings must be single-line — no template literals with newlines

## Modules
- `d1-helpers`: safeExec, ensureTable, ensureIndex, tableExists
- `rate-limit`: RateLimiter class (D1 sliding window, per-user/IP)
- `error`: classifyError, errorTitle, errorRetryHint
- `ssrf`: validateUrl, SSRFResult