import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  ensureTable,
  ensureIndex,
  dropTable,
  tableExists,
  safeRun,
  type D1Database,
  type D1PreparedStatement,
  type D1Result,
} from "../src/d1-helpers";

// Mock D1 that records calls
function createMockD1(): D1Database & { calls: string[] } {
  const calls: string[] = [];
  const mockD1: D1Database = {
    prepare(sql: string) {
      calls.push(sql);
      return {
        bind(..._values: unknown[]) {
          return this;
        },
        first: vi.fn().mockResolvedValue(null),
        run: vi.fn().mockResolvedValue({ success: true, meta: {} }),
        all: vi.fn().mockResolvedValue({ results: [], success: true }),
      } as unknown as D1PreparedStatement;
    },
  };
  return { ...mockD1, calls };
}

describe("ensureTable", () => {
  it("creates a table with single-line SQL", async () => {
    const d1 = createMockD1();
    await ensureTable(d1, "test_table", "id INTEGER PRIMARY KEY, name TEXT");
    expect(d1.calls).toHaveLength(1);
    expect(d1.calls[0]).toBe(
      "CREATE TABLE IF NOT EXISTS test_table (id INTEGER PRIMARY KEY, name TEXT)",
    );
  });

  it("returns true on success", async () => {
    const d1 = createMockD1();
    const result = await ensureTable(d1, "test_table", "id INTEGER");
    expect(result).toBe(true);
  });

  it("returns false on error without throwing", async () => {
    const d1: D1Database = {
      prepare() {
        throw new Error("D1 error");
      },
    };
    const result = await ensureTable(d1, "test_table", "id INTEGER");
    expect(result).toBe(false);
  });
});

describe("ensureIndex", () => {
  it("creates an index with single-line SQL", async () => {
    const d1 = createMockD1();
    await ensureIndex(d1, "idx_test", "test_table(name)");
    expect(d1.calls).toHaveLength(1);
    expect(d1.calls[0]).toBe(
      "CREATE INDEX IF NOT EXISTS idx_test ON test_table(name)",
    );
  });

  it("returns false on error without throwing", async () => {
    const d1: D1Database = {
      prepare() {
        throw new Error("already exists");
      },
    };
    const result = await ensureIndex(d1, "idx_test", "test_table(name)");
    expect(result).toBe(false);
  });
});

describe("dropTable", () => {
  it("drops a table", async () => {
    const d1 = createMockD1();
    await dropTable(d1, "test_table");
    expect(d1.calls).toHaveLength(1);
    expect(d1.calls[0]).toBe("DROP TABLE IF EXISTS test_table");
  });
});

describe("tableExists", () => {
  it("returns true when table exists", async () => {
    const d1: D1Database = {
      prepare() {
        return {
          bind() {
            return this;
          },
          first: vi.fn().mockResolvedValue({ name: "test_table" }),
          run: vi.fn(),
          all: vi.fn(),
        } as unknown as D1PreparedStatement;
      },
    };
    const result = await tableExists(d1, "test_table");
    expect(result).toBe(true);
  });

  it("returns false when table does not exist", async () => {
    const d1: D1Database = {
      prepare() {
        return {
          bind() {
            return this;
          },
          first: vi.fn().mockResolvedValue(null),
          run: vi.fn(),
          all: vi.fn(),
        } as unknown as D1PreparedStatement;
      },
    };
    const result = await tableExists(d1, "missing_table");
    expect(result).toBe(false);
  });
});

describe("safeRun", () => {
  it("returns result on success", async () => {
    const mockResult: D1Result = { success: true, meta: { changes: 1 } };
    const stmt = {
      bind: vi.fn().mockReturnThis(),
      run: vi.fn().mockResolvedValue(mockResult),
    } as unknown as D1PreparedStatement;
    const result = await safeRun(stmt);
    expect(result).toEqual(mockResult);
  });

  it("returns null on error", async () => {
    const stmt = {
      bind: vi.fn().mockReturnThis(),
      run: vi.fn().mockRejectedValue(new Error("D1 error")),
    } as unknown as D1PreparedStatement;
    const result = await safeRun(stmt);
    expect(result).toBeNull();
  });
});