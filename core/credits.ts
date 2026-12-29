/** Firecrawl prices per call, in credits. */
export const PRICE = { people: 5, episodes: 5, search: 15, episode: 5 } as const;

/** One name lookup, a search by person, their episode list, a search inside one show. */
export const MOST_A_CHECK_COSTS = PRICE.people + PRICE.search + PRICE.episodes + PRICE.search;

/** What one network may spend in a day: two of the longest checks, or a few usual ones. */
export const NETWORK_SHARE = 2 * MOST_A_CHECK_COSTS;

/** How many checks these credits pay for, whatever each of them costs in the end. */
export const checksIn = (credits: number) => Math.max(0, Math.floor(credits / MOST_A_CHECK_COSTS));

/** The credits of a check by step, together. */
export const costOf = (costs: Record<string, number>) => Object.values(costs).reduce((sum, cost) => sum + cost, 0);

/** `2026-12-27`, in UTC. */
export const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);
