export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

/** Transcripts and archive excerpts are erased this long after they were made. */
export const KEPT_FOR = DAY;

/** The same press tour repeats itself, so "earlier" starts two months before. */
export const EARLIER_MEANS = 60 * DAY;

/** The day a form means, at noon, so that it is the same day on the reader's own calendar. */
export const dayTyped = (value: string) => new Date(`${value}T12:00`).getTime();
/** 2026-12-27, as a date field wants it. */
export const dayToType = (date: number) => new Date(date).toLocaleDateString("sv-SE");

/** The later of the two statements is not always a new one: an old interview can be checked too. */
export const nowOrLater = (saidAt: number) => (Date.now() - saidAt < 2 * DAY ? "Now" : "Later");

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

/** "5 years 9 months", "4 months", "12 days". */
export function timeBetween(earlier: number, later: number): string {
  const a = new Date(earlier);
  const b = new Date(later);
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (b.getUTCDate() < a.getUTCDate()) months -= 1;
  if (months < 1) return plural(Math.max(0, Math.floor((later - earlier) / DAY)), "day");
  const years = Math.floor(months / 12);
  return [years && plural(years, "year"), months % 12 && plural(months % 12, "month")].filter(Boolean).join(" ");
}

/** 3:05, 1:02:09 */
export function timecode(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const tail = [Math.floor(whole / 60) % 60, whole % 60];
  const hours = Math.floor(whole / 3600);
  const parts = hours ? [hours, ...tail] : tail;
  return parts.map((part, index) => (index ? String(part).padStart(2, "0") : String(part))).join(":");
}

const written = (date: number, timeZone?: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone });

/** 14 Mar 2021. Podcasts are dated in UTC, and today is the reader's own day. */
export const publishedDay = (date: number) => written(date, "UTC");
export const readersDay = (date: number) => written(date);
/** 30 Dec, 02:00, on the reader's own clock. */
export const readersMoment = (date: number) => new Date(date).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
