/** Reads the date (and time) someone asked to be contacted: "the 23rd", "Dec 21 at 11:30 AM", "next month". */
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?`;
const DAY = String.raw`(\d{1,2})(?:st|nd|rd|th)?`;
// Without one of these a date is just a date ("we launched on March 3"), not a request to talk.
const ASKS = /\b(?:connect|call|talk|chat|meet|meeting|coffee|reach|follow|ping|touch|speak|discuss|conversation|swing back|schedule|available|time|after|till|until|works|would be (?:great|good|fine|perfect))\b/i;
const FULL_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
// "in January", "the second week of January", "it will have to be January": a month with no day.
const MONTH_ONLY = new RegExp(String.raw`\b(?:(first|second|third|fourth|last) week of|(in|until|after|around|early|mid|late|be|beginning of|start of|end of))\s+(${FULL_MONTHS.join("|")})\b(?:,?\s+(20\d\d))?`, "i");
const NEW_YEAR = /\b(?:next year|(?:in|after) the new year|early (?:in )?the new year)\b/i;
const WEEKS = ["first", "second", "third", "fourth"];
const WEEK_START: Record<string, number> = { mid: 15, late: 22, "end of": 22 };
const DEFAULT_HOUR = 9;

/** The UTC instant of a wall-clock time in a time zone. Months are 0-based and may overflow. */
export function zonedTime(y: number, m: number, d: number, h: number, min: number, timeZone: string): Date {
  const guess = Date.UTC(y, m, d, h, min);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(guess));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return new Date(guess * 2 - Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")));
}

export function findFollowUpDate(text: string, said: Date, timeZone = process.env.APP_TIMEZONE ?? "America/Toronto"): Date | null {
  if (!ASKS.test(text)) return null;
  const y = said.getUTCFullYear(), m = said.getUTCMonth(), d = said.getUTCDate();
  const t = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b\.?/i.exec(text);
  const hour = t ? (Number(t[1]) % 12) + (t[3].toLowerCase() === "p" ? 12 : 0) : DEFAULT_HOUR;
  const minute = t?.[2] ? Number(t[2]) : 0;
  const at = (year: number, month: number, day: number) => zonedTime(year, month, day, hour, minute, timeZone);

  const monthDay = new RegExp(String.raw`\b${MONTH}\s+${DAY}\b(?!:)`, "i").exec(text);
  const dayMonth = new RegExp(String.raw`\b${DAY}\s+(?:of\s+)?${MONTH}`, "i").exec(text);
  const named = monthDay ? { month: monthDay[1], day: monthDay[2] } : dayMonth ? { month: dayMonth[2], day: dayMonth[1] } : null;
  if (named) {
    const month = MONTHS.indexOf(named.month.slice(0, 3).toLowerCase());
    const day = Number(named.day);
    if (day >= 1 && day <= 31) {
      const first = at(y, month, day);
      return first > said ? first : at(y + 1, month, day);
    }
  }
  // "on the 23rd", "on 21st", "connect on 23": a day of this month, or of the next one if it has passed.
  const dayOnly = /\b(?:on|after)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i.exec(text) ?? /\b(\d{1,2})(?:st|nd|rd|th)\s+(?:at\s+)?\d{1,2}(?::\d{2})?\s*[ap]\.?m\b/i.exec(text) ?? /\b(?:connect|call|talk|chat|meet|follow up)\s+(?:on\s+)(\d{1,2})\b(?![:/.]\d)/i.exec(text);
  if (dayOnly) {
    const day = Number(dayOnly[1]);
    if (day >= 1 && day <= 31) {
      const first = at(y, m, day);
      return first > said ? first : at(y, m + 1, day);
    }
  }
  if (/\bnext month\b/i.test(text)) return at(y, m + 1, 1);
  if (/\bnext week\b/i.test(text)) return at(y, m, d + (((8 - said.getUTCDay()) % 7) || 7));
  // A month or "next year" with no day: take the first working day of that part of it.
  const workday = (year: number, month: number, day: number) => {
    const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
    return at(year, month, day + (weekday === 6 ? 2 : weekday === 0 ? 1 : 0));
  };
  const part = MONTH_ONLY.exec(text);
  if (part) {
    const month = FULL_MONTHS.indexOf(part[3].toLowerCase());
    // "second week" means the second Monday-to-Friday week; "mid" and "late" are days of the month.
    const inYear = (year: number) => {
      if (!part[1]) return workday(year, month, WEEK_START[part[2].toLowerCase()] ?? 1);
      const firstMonday = 1 + ((8 - new Date(Date.UTC(year, month, 1)).getUTCDay()) % 7);
      return at(year, month, firstMonday + 7 * (part[1].toLowerCase() === "last" ? 3 : WEEKS.indexOf(part[1].toLowerCase())));
    };
    if (part[4]) return inYear(Number(part[4]));
    const first = inYear(y);
    return first > said ? first : inYear(y + 1);
  }
  if (NEW_YEAR.test(text)) return workday(y + 1, 0, 5);
  return null;
}
