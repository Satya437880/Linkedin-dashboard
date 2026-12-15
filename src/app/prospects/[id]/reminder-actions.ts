"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { zonedTime } from "@/lib/followUpDate";
import { verifyCsrf } from "@/server/auth/auth";
import { getDb } from "@/server/db/client";
import { alerts, prospects } from "@/server/db/schema";

/** Sets, changes or clears the follow-up date for one prospect. */
export async function setReminder(form: FormData) {
  await verifyCsrf(form);
  const id = Number(form.get("prospectId"));
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(form.get("date") ?? ""));
  const time = /^(\d{2}):(\d{2})/.exec(String(form.get("time") ?? "")) ?? ["", "09", "00"];
  const clear = form.get("intent") === "clear";
  if (!clear && !date) return;
  const at = clear || !date ? null
    : zonedTime(Number(date[1]), Number(date[2]) - 1, Number(date[3]), Number(time[1]), Number(time[2]), process.env.APP_TIMEZONE ?? "America/Toronto");
  const db = getDb();
  await db.update(prospects).set({ nextFollowUpAt: at }).where(eq(prospects.id, id));
  await db.update(alerts).set({ readAt: new Date() }).where(and(eq(alerts.prospectId, id), eq(alerts.type, "follow_up_due"), isNull(alerts.readAt)));
  revalidatePath("/", "layout");
}
