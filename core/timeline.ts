const start = (year: number, month = 0) => Date.UTC(year, month, 1);
const MONTHS = ["Jan", "Apr", "Jul", "Oct"];

/** Room for "2017" on a phone. */
const MOST_LABELS = 10;

export type Timeline = { ticks: { at: number; label: string }[]; at: (date: number) => number };

/** A scale from the earliest mention to today. Places are shares of its width, and today is 1. Years are marked, or
 *  quarters when everything happened within two years. */
export function timeline(earliest: number, today: number): Timeline {
  const first = new Date(earliest).getUTCFullYear();
  const last = new Date(today).getUTCFullYear();
  const marks: { date: number; label: string }[] = [];
  if (last - first < 2) {
    const quarter = Math.floor(new Date(earliest).getUTCMonth() / 3);
    for (let index = quarter; start(first, index * 3) < today; index += 1) {
      const year = first + Math.floor(index / 4);
      const named = index === quarter || index % 4 === 0;
      marks.push({ date: start(first, index * 3), label: named ? `${MONTHS[index % 4]} ${year}` : MONTHS[index % 4]! });
    }
  } else {
    const step = [1, 2, 5, 10].find((years) => (last - first) / years < MOST_LABELS) ?? 20;
    for (let year = Math.floor(first / step) * step; year <= last; year += step) marks.push({ date: start(year), label: String(year) });
  }
  const from = marks[0]!.date;
  const at = (date: number) => Math.min(1, Math.max(0, (date - from) / (today - from || 1)));
  // A label needs room before the edge, where today stands.
  return { ticks: marks.map(({ date, label }) => ({ at: at(date), label })).filter((tick) => tick.at < 0.92), at };
}
