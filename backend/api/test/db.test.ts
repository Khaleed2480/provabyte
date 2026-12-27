import { describe, expect, it } from "vitest";
import { waitForDb, type Queryable } from "../src/db/index.ts";

function flaky(failures: number) {
  let calls = 0;
  const db: Queryable = {
    query: async () => {
      calls++;
      if (calls <= failures) throw new Error("connect ECONNREFUSED");
      return [];
    },
  };
  return { db, calls: () => calls };
}

describe("waiting for the database", () => {
  it("keeps asking until the database answers", async () => {
    const f = flaky(3);
    await waitForDb(f.db, 5, 1);
    expect(f.calls()).toBe(4);
  });

  it("gives up with the real reason when it never answers", async () => {
    const f = flaky(99);
    await expect(waitForDb(f.db, 3, 1)).rejects.toThrow("ECONNREFUSED");
    expect(f.calls()).toBe(3);
  });
});
