import { setReminder } from "@/app/prospects/[id]/reminder-actions";
import { whenText } from "@/lib/reminders";

export function ReminderForm({ csrf, prospectId, at }: { csrf: string; prospectId: number; at: Date | null }) {
  const tz = process.env.APP_TIMEZONE ?? "America/Toronto";
  const date = at ? new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(at) : "";
  const time = at ? new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(at) : "";
  return (
    <form action={setReminder} className="mt-4 flex flex-wrap items-end gap-3">
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="prospectId" value={prospectId} />
      <label className="type-caption font-semibold text-slate-brand">Follow up on
        <input type="date" name="date" defaultValue={date} required className="input mt-1 block" />
      </label>
      <label className="type-caption font-semibold text-slate-brand">Time (Toronto)
        <input type="time" name="time" defaultValue={time} className="input mt-1 block" />
      </label>
      <button type="submit" name="intent" value="set" className="btn btn-secondary btn-sm">{at ? "Change reminder" : "Set reminder"}</button>
      {at && <button type="submit" name="intent" value="clear" formNoValidate className="btn btn-tertiary btn-sm">Clear</button>}
      <p className="type-caption basis-full text-slate-brand">{at ? `Due ${whenText(at)}. ` : ""}Reminders show 1 week before, 2 days before and on the day.</p>
    </form>
  );
}
