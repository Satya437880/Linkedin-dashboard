import Link from "next/link";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { relTime } from "@/lib/format";
import { getDb } from "@/server/db/client";
import { getNotifyPrefs } from "@/server/notifications";
import { alerts, prospects } from "@/server/db/schema";
import { clearAlerts } from "./alert-actions";
import { IconBell } from "./Icons";

const ROW = "flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm text-wine-deep md:px-6 lg:px-8";

export async function AlertBar({ csrf }: { csrf: string }) {
  if (!(await getNotifyPrefs(getDb())).newReplies) return null;
  const replies = await getDb()
      .select({ a: alerts, name: prospects.fullName })
      .from(alerts)
      .leftJoin(prospects, eq(alerts.prospectId, prospects.id))
      .where(and(isNull(alerts.readAt), isNotNull(prospects.lastInboundAt), inArray(alerts.type, ["new_reply"])))
      .orderBy(desc(alerts.createdAt))
      .limit(4);
  if (replies.length === 0) return null;
  return (
    <div role="status" aria-label="Alerts" className="border-b border-line bg-rose/20">
      {replies.length > 0 && (
        <>
          <form action={clearAlerts} className="flex justify-end px-4 pt-2 md:px-6 lg:px-8">
            <input type="hidden" name="csrf" value={csrf} />
            <button type="submit" className="btn btn-tertiary btn-sm">Clear all replies</button>
          </form>
          {replies.map(({ a, name }) => (
            <Link key={a.id} href={`/prospects/${a.prospectId}`} className={`${ROW} hover:bg-rose/30`}>
              <IconBell className="shrink-0" />
              <span className="min-w-0 flex-1">New reply received from <strong>{name}</strong></span>
              <span className="text-slate-brand">{relTime(a.createdAt)}</span>
            </Link>
          ))}
        </>
      )}
    </div>
  );
}
