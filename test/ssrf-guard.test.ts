import { describe, it, expect } from "vitest";
import { validateUrl } from "../src/ssrf-guard";

describe("validateUrl", () => {
  it("accepts valid HTTPS URLs", () => {
    const result = validateUrl("https://api.example.com/endpoint");
    expect(result.ok).toBe(true);
    expect(result.url).toBe("https://api.example.com/endpoint");
  });

  it("accepts valid HTTP URLs", () => {
    const result = validateUrl("http://api.example.com/endpoint");
    expect(result.ok).toBe(true);
    expect(result.url).toBe("http://api.example.com/endpoint");
  });

  it("rejects invalid URL format", () => {
    const result = validateUrl("not-a-url");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Invalid URL");
  });

  it("rejects non-HTTP protocols", () => {
    const result = validateUrl("ftp://files.example.com/data");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("HTTPS and HTTP");
  });

  it("rejects private IPs (10.x.x.x)", () => {
    const result = validateUrl("http://10.0.0.1/internal");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Private IP");
  });

  it("rejects private IPs (192.168.x.x)", () => {
    const result = validateUrl("http://192.168.1.1/admin");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Private IP");
  });

  it("rejects private IPs (172.16-31.x.x)", () => {
    const result = validateUrl("http://172.16.0.1/internal");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Private IP");
  });

  it("rejects loopback (127.0.0.1)", () => {
    const result = validateUrl("http://127.0.0.1:3000/api");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Private");
  });

  it("allows localhost when allowLocalhost is true", () => {
    const result = validateUrl("http://localhost:3000/api", {
      allowLocalhost: true,
    });
    expect(result.ok).toBe(true);
  });

  it("rejects .local hostnames", () => {
    const result = validateUrl("http://myservice.local/api");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Private hostnames");
  });

  it("rejects .internal hostnames", () => {
    const result = validateUrl("http://myapp.internal/api");
    expect(result.ok).toBe(false);
    expect(result.error).toContain("Private hostnames");
  });

  it("allows public hostnames", () => {
    const result = validateUrl("https://api.openai.com/v1/chat");
    expect(result.ok).toBe(true);
  });

  it("strips trailing slashes", () => {
    const result = validateUrl("https://api.example.com/endpoint/");
    expect(result.ok).toBe(true);
    expect(result.url).toBe("https://api.example.com/endpoint");
  });
});