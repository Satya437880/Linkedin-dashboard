/* Loads reply drafts written from the skill (docs/reply-drafts-*.md) into each prospect's Suggested reply.
 * A draft is skipped when the contact asked not to be contacted, we have already answered, or they have written
 * again since it was drafted. Safe to run twice. Without --write it only lists what it would do.
 *   node --env-file=.env.local --import tsx scripts/load-drafts.mts ../docs/reply-drafts-2026-11-26.md [--write]
 */
import { readFileSync } from "node:fs";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { checkDraft } from "../src/server/ai/draftCheck";
import { getBundle } from "../src/server/db/client";
import { aiInsights, messages, prospects } from "../src/server/db/schema";

const write = process.argv.includes("--write");
const files = process.argv.slice(2).filter((a) => a.endsWith(".md")).sort();
const { db } = getBundle();
const everyone = await db.select().from(prospects);
const skipped: string[] = [];
let unchanged = 0;
let loaded = 0;

for (const file of files) {
  const writtenOn = /(\d{4}-\d{2}-\d{2})\.md$/.exec(file)?.[1];
  if (!writtenOn) throw new Error(`${file}: the file name must end in the date it was written`);
  for (const section of readFileSync(file, "utf8").replace(/\r\n/g, "\n").split(/^## /m).slice(1)) {
    const name = section.split("\n")[0].trim();
    const text = /```text\n([\s\S]*?)\n```/.exec(section)?.[1];
    if (!text) continue;
    const matches = everyone.filter((p) => p.fullName.trim() === name);
    if (matches.length !== 1) { skipped.push(`${name}: ${matches.length} contacts with this name`); continue; }
    const p = matches[0];
    if (p.doNotContact) { skipped.push(`${name}: do not contact`); continue; }
    const thread = await db.select().from(messages).where(and(eq(messages.prospectId, p.id), isNull(messages.duplicateOf))).orderBy(asc(messages.sentAt), asc(messages.id));
    const last = thread.at(-1);
    if (!last || last.direction !== "inbound") { skipped.push(`${name}: already answered`); continue; }
    if (last.sentAt.toISOString().slice(0, 10) > writtenOn) { skipped.push(`${name}: wrote again after the draft`); continue; }
    const current = (await db.select().from(aiInsights).where(and(eq(aiInsights.prospectId, p.id), eq(aiInsights.kind, "suggested_reply"))).orderBy(desc(aiInsights.id)).limit(1))[0];
    if ((current?.output as { text?: string } | undefined)?.text === text) { unchanged++; continue; }
    console.log(`  ${name} (now: ${current?.engine ?? "no draft"})`);
    if (write) {
      await db.insert(aiInsights).values({ prospectId: p.id, kind: "suggested_reply", output: { text, check: checkDraft(text) }, engine: "skill", promptVersion: "skill-v1", inputMessageId: last.id });
    }
    loaded++;
  }
}

console.log(`${write ? "Loaded" : "Would load"} ${loaded} drafts. Already in the app: ${unchanged}. Skipped ${skipped.length}:`);
for (const s of skipped) console.log(`  ${s}`);
process.exit(0);
