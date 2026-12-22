import { describe, expect, it } from "vitest";
import { addMember, checkPassword, getAccount, setRole } from "../src/server/auth/accounts";
import { openMemoryDb } from "../src/server/db/testDb";

describe("adding members and changing roles", () => {
  it("adds an active member who can sign in, and refuses a duplicate", async () => {
    const { db } = await openMemoryDb();
    expect(await addMember(db, "sam@example.com", "longenough1", false)).toBe("ok");
    expect(await addMember(db, "sam@example.com", "otherpass99", true)).toBe("exists");
    const a = await getAccount(db, "sam@example.com");
    expect([a?.status, a?.admin]).toEqual(["active", false]);
    expect(await checkPassword(db, "sam@example.com", "longenough1")).not.toBeNull();
  });
  it("makes someone an admin and back without signing them out", async () => {
    const { db } = await openMemoryDb();
    await addMember(db, "kim@example.com", "longenough1", false);
    const v = (await getAccount(db, "kim@example.com"))!.version;
    await setRole(db, "kim@example.com", true);
    expect((await getAccount(db, "kim@example.com"))?.admin).toBe(true);
    await setRole(db, "kim@example.com", false);
    const after = await getAccount(db, "kim@example.com");
    expect([after?.admin, after?.version]).toEqual([false, v]);
  });
});
