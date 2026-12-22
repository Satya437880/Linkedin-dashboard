import { describe, expect, it } from "vitest";
import { addMember, checkPassword, getAccount } from "../src/server/auth/accounts";
import { openMemoryDb } from "../src/server/db/testDb";
import { acceptInvite, createInvite, getInvite, listInvites, revokeInvite } from "../src/server/invites";

const now = new Date("2026-12-20T12:00:00Z");

describe("invites", () => {
  it("lets the invited person choose their own password and sign in", async () => {
    const { db } = await openMemoryDb();
    const r = await createInvite(db, "new@example.com", false, "boss@example.com", now);
    if (r === "exists") throw new Error("unexpected");
    expect((await getInvite(db, r.token, now))?.email).toBe("new@example.com");
    const account = await acceptInvite(db, r.token, "my-own-password", now);
    expect([account?.status, account?.admin]).toEqual(["active", false]);
    expect(await checkPassword(db, "new@example.com", "my-own-password")).not.toBeNull();
  });
  it("works once only", async () => {
    const { db } = await openMemoryDb();
    const r = await createInvite(db, "a@example.com", true, "boss@example.com", now);
    if (r === "exists") throw new Error("unexpected");
    expect(await acceptInvite(db, r.token, "first-password", now)).not.toBeNull();
    expect(await acceptInvite(db, r.token, "second-password", now)).toBeNull();
    expect((await getAccount(db, "a@example.com"))?.admin).toBe(true);
  });
  it("expires after 7 days and rejects made-up tokens", async () => {
    const { db } = await openMemoryDb();
    const r = await createInvite(db, "b@example.com", false, "boss@example.com", now);
    if (r === "exists") throw new Error("unexpected");
    expect(await getInvite(db, r.token, new Date("2026-12-28T12:00:00Z"))).toBeNull();
    expect(await getInvite(db, "x".repeat(43), now)).toBeNull();
  });
  it("a resend replaces the old link; cancel removes it; existing accounts are refused", async () => {
    const { db } = await openMemoryDb();
    const one = await createInvite(db, "c@example.com", false, "boss@example.com", now);
    const two = await createInvite(db, "c@example.com", false, "boss@example.com", now);
    if (one === "exists" || two === "exists") throw new Error("unexpected");
    expect(await getInvite(db, one.token, now)).toBeNull();
    expect(await listInvites(db)).toHaveLength(1);
    await revokeInvite(db, "c@example.com");
    expect(await listInvites(db)).toHaveLength(0);
    await addMember(db, "d@example.com", "longenough1", false);
    expect(await createInvite(db, "d@example.com", false, "boss@example.com", now)).toBe("exists");
  });
});
