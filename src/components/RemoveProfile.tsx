"use client";
import { useState } from "react";
import { removeProspect } from "@/app/prospects/[id]/remove-actions";

/** Archive (can be undone) or delete (cannot), each behind a confirm step. */
export function RemoveProfile({ csrf, prospectId, name, archived }: { csrf: string; prospectId: number; name: string; archived: boolean }) {
  const [ask, setAsk] = useState<"archive" | "delete" | null>(null);
  return (
    <form action={removeProspect} className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="prospectId" value={prospectId} />
      {ask === null ? (
        <>
          {archived
            ? <button type="submit" name="intent" value="restore" className="btn btn-secondary btn-sm">Restore profile</button>
            : <button type="button" onClick={() => setAsk("archive")} className="btn btn-secondary btn-sm">Archive</button>}
          <button type="button" onClick={() => setAsk("delete")} className="btn btn-tertiary btn-sm text-danger">Delete</button>
        </>
      ) : (
        <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label={`Confirm ${ask}`}>
          <span className="type-caption font-medium">
            {ask === "archive" ? `Archive ${name}? They leave every list and reminder. You can restore them later.` : `Delete ${name} for good? All messages and notes are erased. This cannot be undone.`}
          </span>
          <button type="submit" name="intent" value={ask} className={ask === "delete" ? "btn btn-sm border-danger bg-danger text-white hover:opacity-90" : "btn btn-primary btn-sm"}>
            {ask === "delete" ? "Yes, delete" : "Yes, archive"}
          </button>
          <button type="button" onClick={() => setAsk(null)} className="btn btn-tertiary btn-sm">Keep</button>
        </span>
      )}
    </form>
  );
}
