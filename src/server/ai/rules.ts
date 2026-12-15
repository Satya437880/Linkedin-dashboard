import { z } from "zod";

export const intentSchema = z.object({
  category: z.enum(["hot", "warm", "cold", "not_now", "negative"]),
  confidence: z.number().min(0).max(1),
  sentiment: z.enum(["positive", "neutral", "negative"]),
  reason: z.string(),
  evidence_quote: z.string(),
  follow_up_date: z.string().nullable(),
  stop_contact: z.boolean(),
});
export type Intent = z.infer<typeof intentSchema>;

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

type Rule = { category: Intent["category"]; patterns: RegExp[]; stop?: boolean; dated?: boolean };

// Order matters: first matching group wins.
const RULES: Rule[] = [
  { category: "negative", stop: true, patterns: [/remove me/i, /\btake (?:me|us) off\b/i, /\bremove us\b/i, /stop messaging/i, /stop contacting/i, /unsubscribe/i, /do not contact/i, /don'?t contact/i] },
  { category: "negative", patterns: [/already have a supplier/i, /not interested/i, /no longer interested/i, /\b(?:don'?t|do not) (?:use|need|require|buy) (?:any )?(?:machined|machining|\w+ parts)/i, /\bno needs? for\b/i] },
  // Willing to talk and names a month: a hot lead with a date, not "not now". "We should talk, but it will have to be January."
  { category: "hot", dated: true, patterns: [new RegExp(String.raw`\b(?:we should|let'?s|happy to|glad to|open to|would like to|love to|can)\s+(?:talk|chat|connect|meet|speak|catch up|have a (?:call|chat|meeting))\b[^.!?]{0,80}\b(?:${MONTHS.join("|")})\b`, "i")] },
  { category: "not_now", patterns: [/\bno,? thank(?:s| you)\b/i, /\bnot at this time\b/i, /\b(?:we'?re|we are|i am|i'm) (?:ok|okay|fine|good|all set|set) for now\b/i, /next quarter/i, /in (\d+|three|two|six) months?/i, /\bin (?:a|one|two|three|\d+) (?:weeks?|months?)\b/i, new RegExp(String.raw`\b(?:in|by|after|until|around|early|mid|late|be)\s+(?:${MONTHS.join("|")})`, "i"), /future requirement/i, /later this year/i, /not right now/i, /next year/i, /\bpretty happy with\b/i, /\bany ?time soon\b/i, /\bpass for now\b/i, /\b(?:ok|okay|good|fine|all set) for now\b/i] },
  { category: "not_now", patterns: [/\bunfortunately,? (?:i |we )?(?:won'?t|will not|can'?t|cannot) be able\b/i, /\bfor now we have no plans?\b/i, /\bwe should (?:talk|chat|connect|meet)\b.{0,40}\b(?:but|though)\b/i] },
  { category: "hot", patterns: [/\bcalendly\b/i, /\btime ?slots?\b/i, /\bintro(?:ductory)? (?:call|chat|meeting)\b/i, /\b(?:open|happy|glad|available) (?:to|for) (?:an? |a quick )?(?:call|chat|meeting|discussion)\b/i, /\bwould you be open to (?:getting on )?a (?:call|chat|meeting)\b/i, /\bsend (?:me |us )?(?:your|the|a) (?:company )?(?:presentation|deck|profile)\b/i, /\bwe should (?:talk|chat|connect|meet)\b/i] },
  { category: "cold", patterns: [/\b(?:no longer|not longer) (?:work|working|with|at)\b/i, /\bpass on (?:the|this) opportunity\b/i, /not currently interested/i, /no active projects?/i, /nothing at the moment/i, /\b(?:i will|i'll|will) (?:let you know|keep (?:you|this|it|maple mpss) in mind)\b/i] },
  { category: "hot", patterns: [/quotation/i, /\bquote\b/i, /pricing/i, /\bprice\b/i, /\bsamples?\b/i, /looking for a supplier/i, /project discussion/i, /\binterested in (?:speaking|talking|meeting|a (?:quick )?(?:chat|call))\b/i, /\bwhat times?\b.*\bavailable\b/i, /\byour availability\b/i, /let'?s (?:connect|chat|talk|meet)\b/i, /\bschedule a\b.*\b(?:chat|call|meeting)\b/i, /\bsend me an email\b/i, /\bdxf\b/i] },
  { category: "warm", patterns: [/send (me )?(some )?information/i, /brochure/i, /capabilit/i, /more details?/i, /\bare you a manufacturer\b/i, /\b(?:looking forward to|open to) learning more\b/i, /\btell me more\b/i, /\b(?:like|love|happy|interested) to (?:learn|know|hear) more\b/i] },
];

const REASONS: Record<Intent["category"], string> = {
  hot: "Prospect is asking about pricing, samples or an active project.",
  warm: "Prospect wants more information about our capabilities.",
  cold: "Prospect says they have no current need.",
  not_now: "Prospect is interested later, not right now.",
  negative: "Prospect is declining or asking us to stop.",
};

function sentenceWith(text: string, m: RegExpMatchArray): string {
  const idx = m.index ?? 0;
  const start = Math.max(text.lastIndexOf(".", idx), text.lastIndexOf("?", idx), text.lastIndexOf("!", idx), text.lastIndexOf("\n", idx)) + 1;
  const ends = [".", "?", "!", "\n"].map((c) => text.indexOf(c, idx)).filter((i) => i >= 0);
  const end = ends.length ? Math.min(...ends) + 1 : text.length;
  return text.slice(start, end).trim();
}

export function firstBusinessDayOfNextQuarter(now: Date): Date {
  const q = Math.floor(now.getUTCMonth() / 3);
  const d = new Date(Date.UTC(now.getUTCFullYear() + (q === 3 ? 1 : 0), ((q + 1) % 4) * 3, 1, 12));
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

function notNowDate(text: string, now: Date): Date {
  if (/next quarter/i.test(text)) return firstBusinessDayOfNextQuarter(now);
  // "in January", "early March", "after June 15", "in March 2027": a named month, this year or the next one that is still ahead.
  const mm = text.match(new RegExp(String.raw`\b(in|by|after|until|around|early|mid|late|be)\s+(${MONTHS.join("|")})\b(?:\s+(\d{1,2})(?!\d))?(?:,?\s+(20\d\d))?`, "i"));
  if (mm) {
    const month = MONTHS.indexOf(mm[2].toLowerCase());
    const day = mm[3] ? Math.min(Number(mm[3]), 28) : /^mid$/i.test(mm[1]) ? 15 : /^late$/i.test(mm[1]) ? 22 : 1;
    let year = mm[4] ? Number(mm[4]) : now.getUTCFullYear();
    let d = new Date(Date.UTC(year, month, day, 12));
    if (!mm[4] && d.getTime() <= now.getTime()) d = new Date(Date.UTC(++year, month, day, 12));
    return d;
  }
  const w = text.match(/in (a|one|two|three|\d+) (week|month)s?/i);
  if (w && w[2].toLowerCase() === "week") {
    const n = ({ a: 1, one: 1, two: 2, three: 3 } as Record<string, number>)[w[1].toLowerCase()] ?? Number(w[1]);
    return new Date(now.getTime() + n * 7 * 86_400_000);
  }
  if (/next year/i.test(text)) return new Date(Date.UTC(now.getUTCFullYear() + 1, 0, 5, 12));
  const m = text.match(/in (\d+|a|one|two|three|six) months?/i);
  if (m) {
    const n = ({ a: 1, one: 1, two: 2, three: 3, six: 6 } as Record<string, number>)[m[1].toLowerCase()] ?? Number(m[1]);
    const d = new Date(now);
    d.setUTCMonth(d.getUTCMonth() + n);
    return d;
  }
  return new Date(now.getTime() + 90 * 86_400_000);
}

/** Keyword rules. Returns null when nothing matches (category stays unclassified). */
export function classifyByRules(raw: string, now = new Date()): Intent | null {
  const text = raw.replace(/’/g, "'"); // phones type curly apostrophes
  for (const rule of RULES) {
    for (const p of rule.patterns) {
      const m = text.match(p);
      if (!m) continue;
      return {
        category: rule.category,
        confidence: 0.6,
        sentiment: rule.category === "hot" || rule.category === "warm" ? "positive" : rule.category === "negative" ? "negative" : "neutral",
        reason: REASONS[rule.category],
        evidence_quote: sentenceWith(text, m),
        follow_up_date: rule.category === "not_now" || rule.dated ? notNowDate(text, now).toISOString() : null,
        stop_contact: !!rule.stop,
      };
    }
  }
  return null;
}

export const NEXT_ACTIONS = ["send_capability_deck", "schedule_meeting", "share_quotation", "follow_up_in_days", "answer_question", "no_action"] as const;
export type NextAction = { action: (typeof NEXT_ACTIONS)[number]; reason: string; days?: number };

export function nextActionByRules(intent: Intent | null, text: string): NextAction {
  if (!intent) return { action: text.includes("?") ? "answer_question" : "no_action", reason: "No clear buying signal; review the message." };
  switch (intent.category) {
    case "warm": return { action: "send_capability_deck", reason: "They asked for more detail on what we can do." };
    case "hot": return /quot|pric/i.test(text)
      ? { action: "share_quotation", reason: "They asked about pricing or a quotation." }
      : { action: "schedule_meeting", reason: "They are discussing a project or samples." };
    case "not_now": return { action: "follow_up_in_days", days: 90, reason: "They want to revisit later." };
    case "cold": return { action: "follow_up_in_days", days: 90, reason: "No current need; check back later." };
    default: return { action: "no_action", reason: "They declined or asked us to stop." };
  }
}
