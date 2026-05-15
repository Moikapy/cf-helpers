import { describe, it, expect } from "vitest";
import { classifyError, errorTitle, errorRetryHint, type ErrorKind } from "../src/error-classifier";

describe("classifyError", () => {
  it("classifies rate limit errors", () => {
    expect(classifyError("Rate limit reached")).toBe("rate_limit");
    expect(classifyError("429 Too Many Requests")).toBe("rate_limit");
    expect(classifyError("free-models-per-min exceeded")).toBe("rate_limit");
    expect(classifyError("Too many requests")).toBe("rate_limit");
    expect(classifyError("Quota exceeded")).toBe("rate_limit");
  });

  it("classifies network errors", () => {
    expect(classifyError("Network error")).toBe("network");
    expect(classifyError("Failed to fetch")).toBe("network");
    expect(classifyError("Connection interrupted")).toBe("network");
    expect(classifyError("body stream already read")).toBe("network");
    expect(classifyError("ECONNRESET")).toBe("network");
    expect(classifyError("Timeout")).toBe("network");
  });

  it("classifies auth errors", () => {
    expect(classifyError("No API key")).toBe("auth");
    expect(classifyError("Sign in for access")).toBe("auth");
    expect(classifyError("401 Unauthorized")).toBe("auth");
    expect(classifyError("403 Forbidden")).toBe("auth");
    expect(classifyError("Invalid API key")).toBe("auth");
  });

  it("classifies general errors as fallback", () => {
    expect(classifyError("Something went wrong")).toBe("general");
    expect(classifyError("Unknown error")).toBe("general");
    expect(classifyError("")).toBe("general");
  });

  it("is case-insensitive", () => {
    expect(classifyError("RATE LIMIT")).toBe("rate_limit");
    expect(classifyError("Network Error")).toBe("network");
    expect(classifyError("Sign In Required")).toBe("auth");
  });

  it("prioritizes rate_limit over network and auth", () => {
    // If a message has both rate limit and network keywords, rate limit wins
    expect(classifyError("Rate limit on network")).toBe("rate_limit");
  });
});

describe("errorTitle", () => {
  it("returns human-readable titles", () => {
    expect(errorTitle("rate_limit")).toBe("Rate Limit");
    expect(errorTitle("network")).toBe("Connection Error");
    expect(errorTitle("auth")).toBe("Authentication Required");
    expect(errorTitle("general")).toBe("Error");
  });
});

describe("errorRetryHint", () => {
  it("returns actionable retry hints", () => {
    expect(errorRetryHint("rate_limit")).toContain("Wait");
    expect(errorRetryHint("network")).toContain("connection");
    expect(errorRetryHint("auth")).toContain("Sign in");
    expect(errorRetryHint("general")).toContain("Try again");
  });
});