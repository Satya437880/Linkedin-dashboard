import Link from "next/link";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import { setReminder } from "@/app/prospects/[id]/reminder-actions";
import { Shell } from "@/components/Shell";
import { catOf } from "@/components/Pills";
import { IconBell } from "@/components/Icons";
import { EmptyState, PageHeader } from "@/components/ui";
import { isAcceptNote, isConnectNote } from "@/lib/clean";
import { fmtDateTime, relTime, TZ } from "@/lib/format";
import { daysUntil, whenText } from "@/lib/reminders";
import { requireSession } from "@/server/auth/auth";
import { getDb } from "@/server/db/client";
import { companies, messages, prospects } from "@/server/db/schema";

export const dynamic = "force-dynamic";

type Person = typeof prospects.$inferSelect;

/** What happens next, from who spoke last and whether the date has come. */
function nextStep(p: Person): { text: string; tone: "act" | "wait" | "later" } {
  const days = daysUntil(p.nextFollowUpAt!);
  const theyLast = !!p.lastInboundAt && !(p.lastOutboundAt && p.lastOutboundAt > p.lastInboundAt);
  if (theyLast) return { text: `They replied ${relTime(p.lastInboundAt)}. Reply to them.`, tone: "act" };
  if (days <= 0) return { text: p.lastOutboundAt ? `You wrote ${relTime(p.lastOutboundAt)} and they have not answered. Follow up now.` : "No message sent yet. Follow up now.", tone: "act" };
  return { text: p.lastOutboundAt ? `You wrote ${relTime(p.lastOutboundAt)}. Waiting for them until ${fmtDateTime(p.nextFollowUpAt!)}.` : `Follow up on ${fmtDateTime(p.nextFollowUpAt!)}.`, tone: "wait" };
}

const TONE = { act: "bg-wine text-white", wait: "bg-cream text-ink", later: "bg-cream text-ink" } as const;

export default async function RemindersPage() {
  const session = await requireSession();
  const db = getDb();
  // Only people with a date set. Clearing the date, blocking (do not contact) or archiving removes them from this list.
  const rows = await db
    .select({ p: prospects, company: companies.name })
    .from(prospects)
    .leftJoin(companies, eq(prospects.companyId, companies.id))
    .where(and(isNotNull(prospects.nextFollowUpAt), eq(prospects.doNotContact, false), ne(prospects.category, "negative"), isNull(prospects.archivedAt)))
    .orderBy(asc(prospects.nextFollowUpAt));

  // Latest message each way, per person.
  const last = new Map<string, { text: string; at: Date }>();
  if (rows.length) {
    const recent = await db
      .select({ prospectId: messages.prospectId, direction: messages.direction, text: messages.text, sentAt: messages.sentAt })
      .from(messages)
      .where(and(inArray(messages.prospectId, rows.map((r) => r.p.id)), isNull(messages.duplicateOf)))
      .orderBy(desc(messages.sentAt));
    for (const m of recent) {
      if (isConnectNote(m.text) || (m.direction === "inbound" && isAcceptNote(m.text))) continue;
      const k = `${m.prospectId}:${m.direction}`;
      if (!last.has(k)) last.set(k, { text: m.text, at: m.sentAt });
    }
  }

  // Grouped by category in this order; inside each group, the soonest date first.
  const ORDER = [
    { key: "hot", title: "Hot leads" },
    { key: "warm", title: "Positive" },
    { key: "not_now", title: "Not at this time" },
    { key: "cold", title: "Cold" },
  ];
  const groups = ORDER.map((o) => ({ title: o.title, people: rows.filter((r) => catOf(r.p.category) === o.key) }));
  const mon = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: TZ() });
  const day = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: TZ() });

  return (
    <Shell>
      <PageHeader title="Reminders" description="Everyone you plan to follow up with, and what happens next. Clear a date or mark them Negative or do-not-contact and they leave this list." />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {groups.map((g) => (
          <div key={g.title} className="card p-4 md:p-5">
            <p className="type-caption font-semibold text-slate-brand">{g.title}</p>
            <p className="type-h3 mt-1">{g.people.length}</p>
          </div>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState title="No reminders" body="Set a follow-up date on a prospect's page and it will show here." action={<Link href="/prospects" className="btn btn-secondary">Open prospects</Link>} />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {groups.filter((g) => g.people.length > 0).map((g) => (
            <section key={g.title} aria-label={g.title}>
              <div className="mb-3 flex items-baseline gap-3">
                <h2 className="type-h3">{g.title}</h2>
                <span className="type-caption text-slate-brand">{g.people.length}</span>
              </div>
              <ul className="flex flex-col gap-3">
                {g.people.map(({ p, company }) => {
                  const step = nextStep(p);
                  const they = last.get(`${p.id}:inbound`);
                  const ours = last.get(`${p.id}:outbound`);
                  const role = [p.designation, company].filter(Boolean).join(" at ");
                  return (
                    <li key={p.id} className="card flex flex-col gap-4 p-4 md:flex-row md:p-5">
                      <div className="flex shrink-0 items-center gap-3 md:w-40 md:flex-col md:items-start md:gap-1">
                        <div className="flex h-14 w-14 flex-col items-center justify-center rounded-lg bg-cream" aria-hidden="true">
                          <span className="text-xs font-semibold uppercase text-slate-brand">{mon.format(p.nextFollowUpAt!)}</span>
                          <span className="text-xl font-semibold leading-none">{day.format(p.nextFollowUpAt!)}</span>
                        </div>
                        <div>
                          <p className="type-caption font-semibold">{whenText(p.nextFollowUpAt!)}</p>
                          <p className="type-caption text-slate-brand">{fmtDateTime(p.nextFollowUpAt!)}</p>
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Link href={`/prospects/${p.id}`} className="type-body font-semibold text-wine underline-offset-2 hover:underline">{p.fullName}</Link>
                        </div>
                        {role && <p className="type-caption -mt-2 text-slate-brand">{role}</p>}
                        <p className={`type-caption inline-flex w-fit max-w-full items-start gap-2 rounded-lg px-3 py-2 font-medium ${TONE[step.tone]}`}>
                          <IconBell className="mt-0.5 h-4 w-4 shrink-0" />
                          <span><span className="font-semibold">Next: </span>{step.text}</span>
                        </p>
                        <div className="type-caption flex flex-col gap-1">
                          {they && <p className="line-clamp-2"><span className="font-semibold text-slate-brand">{p.fullName.split(" ")[0]} ({relTime(they.at)}): </span>{they.text}</p>}
                          {ours && <p className="line-clamp-2"><span className="font-semibold text-slate-brand">You ({relTime(ours.at)}): </span>{ours.text}</p>}
                          {!they && !ours && <p className="text-slate-brand">No messages captured yet.</p>}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-row gap-2 md:flex-col md:items-stretch">
                        <Link href={`/prospects/${p.id}`} className="btn btn-secondary btn-sm">Open</Link>
                        <form action={setReminder}>
                          <input type="hidden" name="csrf" value={session.csrf} />
                          <input type="hidden" name="prospectId" value={p.id} />
                          <button type="submit" name="intent" value="clear" className="btn btn-tertiary btn-sm w-full">Remove<span className="sr-only"> reminder for {p.fullName}</span></button>
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Shell>
  );
}
