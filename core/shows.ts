/** The show where the person speaks most often. Ties go to the one listed first, which is the most recent. */
export function mostFrequentShow(shows: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>();
  for (const show of shows) if (show) counts.set(show, (counts.get(show) ?? 0) + 1);
  let best: string | null = null;
  for (const [show, count] of counts) if (best === null || count > counts.get(best)!) best = show;
  return best;
}
