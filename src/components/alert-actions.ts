"use server";

import { isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { verifyCsrf } from "@/server/auth/auth";
import { getDb } from "@/server/db/client";
import { alerts } from "@/server/db/schema";

/** Marks every unread alert as read, including ones beyond the four the bar shows. */
export async function clearAlerts(form: FormData) {
  await verifyCsrf(form);
  await getDb().update(alerts).set({ readAt: new Date() }).where(isNull(alerts.readAt));
  revalidatePath("/", "layout");
}
