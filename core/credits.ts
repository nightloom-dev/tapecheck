/** Firecrawl prices per call, in credits. */
export const PRICE = { people: 5, episodes: 5, search: 15, episode: 5 } as const;

/** One name lookup, a search by person, their episode list, a search inside one show, the original link. */
export const MOST_A_CHECK_COSTS = PRICE.people + PRICE.search + PRICE.episodes + PRICE.search + PRICE.episode;

export type Day = { spent: number; reserved: number };

export const canAffordCheck = (day: Day, limit: number) => day.spent + day.reserved + MOST_A_CHECK_COSTS <= limit;

/** `2026-12-27`, in UTC. */
export const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);
