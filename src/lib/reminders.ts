/** Reminders are raised one week before the date, two days before, and on the day. */
export function reminderStage(due: Date, now = new Date()): "due" | "2d" | "7d" | null {
  const days = daysUntil(due, now);
  return days <= 0 ? "due" : days <= 2 ? "2d" : days <= 7 ? "7d" : null;
}

/** Whole calendar days from now to the date, in the app's time zone. */
export function daysUntil(due: Date, now = new Date()): number {
  const day = (x: Date) => Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: process.env.APP_TIMEZONE ?? "America/Toronto" }).format(x));
  return Math.round((day(due) - day(now)) / 86_400_000);
}

export function whenText(due: Date, now = new Date()): string {
  const days = daysUntil(due, now);
  return days === 0 ? "today" : days === 1 ? "tomorrow" : days > 0 ? `in ${days} days` : `${-days} days overdue`;
}
