/** `theirs`: said by the person the check is about. */
export type Line = { speaker: string; host: boolean; theirs: boolean; seconds: number; text: string };

export type Person = { slug: string; name: string; about: string };

/** A few minutes of an earlier podcast, as the archive returned them. */
export type Excerpt = {
  episodeId: string;
  show: string;
  episode: string;
  hosts: string[];
  publishedAt: number;
  link: string;
  lines: Line[];
};

/** The part of an excerpt that is shown: the quote and the lines around it. */
export type Quote = { lines: Line[]; first: number; last: number };

const LINES_AROUND = 3;
const SHORT = 40;
const LONGEST_QUOTE = 4;

const words = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

const TITLES = new Set(["dr", "mr", "mrs", "ms", "prof", "professor", "sir", "senator", "president", "governor"]);
const GENERATIONS = new Set(["jr", "sr", "ii", "iii", "iv"]);

/** Compares names, for speakers the archive did not recognise. It writes "Dr. Dana Whitlock", "Dan Whitlock" or "Whitlock"
 *  for the same person. A first name, an initial or a "Jr." that the person does not have means a relative or a namesake:
 *  losing a quote is better than giving somebody the words of another. */
export function isSpokenBy(speaker: string, person: string): boolean {
  const known = words(person);
  const family = known.findLast((word) => !GENERATIONS.has(word));
  const spoken = words(speaker);
  if (!family || !spoken.includes(family)) return false;
  const given = spoken.filter((word) => word !== family && !TITLES.has(word));
  if (known.some((word) => GENERATIONS.has(word) && !given.includes(word))) return false;
  if (!given.length) return true;
  return given.every((word) => (GENERATIONS.has(word) ? known.includes(word) : known.some((name) => name !== family && name.startsWith(word))));
}

/** One turn in the archive can last a minute. Cut into sentences, a quote is as long as its thought. A few words like "Yes."
 *  stay with the sentence after them, and the time of the turn is shared out by length. */
export function bySentence({ text, ...line }: Line, end: number): Line[] {
  const pieces: string[] = [];
  for (const piece of text.split(/(?<=[.?!]["”’]?)(?<!\b(?:Dr|Mr|Mrs|Ms|St|vs|\p{Lu})\.)\s+(?=["“‘]?[\p{Lu}\d])/u)) {
    const before = pieces.at(-1);
    if (before !== undefined && before.length < SHORT) pieces[pieces.length - 1] = `${before} ${piece}`;
    else pieces.push(piece);
  }
  let said = 0;
  return pieces.map((piece) => {
    const seconds = line.seconds + (Math.max(0, end - line.seconds) * said) / text.length;
    said += piece.length + 1;
    return { ...line, seconds, text: piece };
  });
}

/** Copies the lines `first` to `last` if the person spoke every one of them. The model proposes the numbers,
 *  so everything about them is checked here. */
export function quoteFrom(lines: Line[], first: number, last: number): Quote | null {
  if (!Number.isInteger(first) || !Number.isInteger(last)) return null;
  if (first < 0 || last < first || last >= lines.length || last - first >= LONGEST_QUOTE) return null;
  const quoted = lines.slice(first, last + 1);
  if (!quoted.every((line) => line.theirs && line.text.trim())) return null;
  const from = Math.max(0, first - LINES_AROUND);
  return { lines: lines.slice(from, last + 1 + LINES_AROUND), first: first - from, last: last - from };
}

/** Finds a sentence inside the line it was taken from, so the screen can mark it. */
export function findSentence(line: string, sentence: string): string | null {
  const wanted = sentence.trim();
  if (wanted.length < 12) return null;
  const at = line.toLowerCase().indexOf(wanted.toLowerCase());
  return at < 0 ? null : line.slice(at, at + wanted.length);
}

/** Cuts a line so that every sentence to check ends its own piece, with the words before it. The rest closes the last one. */
export function cutAtSentences<T extends { sentence: string }>(line: string, marks: T[]): { before: string; mark: T | null; after: string }[] {
  const pieces: { before: string; mark: T | null; after: string }[] = [];
  let from = 0;
  for (const { mark, at } of marks.map((mark) => ({ mark, at: line.indexOf(mark.sentence) })).sort((a, b) => a.at - b.at)) {
    if (at < from) continue;
    pieces.push({ before: line.slice(from, at), mark, after: "" });
    from = at + mark.sentence.length;
  }
  const last = pieces.at(-1);
  if (!last) return [{ before: line, mark: null, after: "" }];
  last.after = line.slice(from);
  return pieces;
}
