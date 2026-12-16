"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verifyCsrf } from "@/server/auth/auth";
import { getBundle } from "@/server/db/client";
import { archiveProspect, deleteProspect, restoreProspect } from "@/server/prospects/remove";

/** Archive, restore or permanently delete one person. */
export async function removeProspect(form: FormData) {
  await verifyCsrf(form);
  const id = Number(form.get("prospectId"));
  if (!Number.isInteger(id) || id <= 0) return;
  const intent = form.get("intent");
  const b = getBundle();
  if (intent === "archive") await archiveProspect(b, id);
  else if (intent === "restore") await restoreProspect(b, id);
  else if (intent === "delete") await deleteProspect(b, id);
  else return;
  revalidatePath("/", "layout");
  redirect(intent === "restore" ? `/prospects/${id}` : "/prospects");
}
