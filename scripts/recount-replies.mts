/* Removes connection acceptances from reply counts. Safe to run twice. Without --write it only lists.
 *   node --env-file=.env.local --import tsx scripts/recount-replies.mts [--write]
 */
import { and, eq, isNotNull } from "drizzle-orm";
import { isAcceptNote } from "../src/lib/clean";
import { getBundle } from "../src/server/db/client";
import { messages, prospects } from "../src/server/db/schema";

const write = process.argv.includes("--write");
const { db } = getBundle();
let removed = 0;
let redated = 0;

for (const p of await db.select().from(prospects).where(isNotNull(prospects.lastInboundAt))) {
  const inbound = await db.select().from(messages).where(and(eq(messages.prospectId, p.id), eq(messages.direction, "inbound")));
  if (!inbound.some((m) => isAcceptNote(m.text))) continue;
  const last = inbound.filter((m) => !isAcceptNote(m.text)).map((m) => m.sentAt).sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  if (last?.getTime() === p.lastInboundAt?.getTime()) continue;
  if (last) redated++;
  else { removed++; console.log("  " + p.fullName); }
  if (write) await db.update(prospects).set({ lastInboundAt: last }).where(eq(prospects.id, p.id));
}

console.log((write ? "Removed " : "Would remove ") + removed + " people who only accepted. Reply date corrected for " + redated + ".");
process.exit(0);
