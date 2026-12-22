import { beforeAll, describe, expect, it } from "vitest";
import { openMemoryDb } from "../src/server/db/testDb";
import { settings } from "../src/server/db/schema";
import { clearMailConfig, getMailConfig, saveMailConfig } from "../src/server/mailer";
import { open, seal } from "../src/server/secretbox";

beforeAll(() => { process.env.CRON_SECRET = "test-secret-long-enough-123"; delete process.env.SESSION_SECRET; delete process.env.SMTP_HOST; });

describe("mailbox password storage", () => {
  it("seals and opens, and rejects tampering", () => {
    const s = seal("app-pass-123");
    expect(s).not.toContain("app-pass-123");
    expect(open(s)).toBe("app-pass-123");
    expect(open(s.slice(0, -2) + "xx")).toBeNull();
  });
  it("saves a mailbox encrypted, reads it back, and clears it", async () => {
    const { db } = await openMemoryDb();
    expect(await getMailConfig(db)).toBeNull();
    await saveMailConfig(db, { host: "smtp.zoho.com", port: 465, user: "a@b.com", pass: "secret-app-pass", from: "a@b.com", appUrl: "https://x.app", region: "com" });
    const raw = JSON.stringify((await db.select().from(settings)).find((r) => r.key === "mail")?.value);
    expect(raw).not.toContain("secret-app-pass");
    const c = await getMailConfig(db);
    expect([c?.user, c?.pass, c?.appUrl, c?.source]).toEqual(["a@b.com", "secret-app-pass", "https://x.app", "page"]);
    await clearMailConfig(db);
    expect(await getMailConfig(db)).toBeNull();
  });
});
