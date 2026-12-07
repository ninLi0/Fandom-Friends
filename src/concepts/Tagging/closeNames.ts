/**
 * Close matches for tag suggestions: a name typed with a typo, two swapped letters, a missing accent,
 * or other spacing and punctuation. `_suggest` uses them only to fill the places its exact, prefix,
 * and contains matches leave free, so nothing those find moves.
 *
 * Both sides are folded first: compatibility forms unified, accents removed, lowercase, and everything
 * but letters and digits dropped, so "Sketch swaps", "sketchswaps", and "sketch-swaps" are the same.
 * The folded text is then compared from the start of each word of each name, allowing a few edits
 * (an added, missing, or changed letter, or two neighbors swapped). How many depends on its length,
 * and on whether the match ends where a word ends or partway into a longer word:
 *
 * | Folded text | Edits, ending a word | Edits, partway into a word |
 * | --- | --- | --- |
 * | 1 or 2 characters | no close matching | no close matching |
 * | 3 characters | 0 | 0 |
 * | 4 or 5 characters | 1 | 0 |
 * | 6 or 7 characters | 1 | 1 |
 * | 8 or 9 characters | 2 | 1 |
 * | 10 or more characters | 2 | 2 |
 *
 * The first letter must also be right (or swapped with the second), which keeps a short word such as
 * "land" from finding the "and" in another name.
 */

/** A stored tag: its identity, its name, and any other names it carries itself. */
export interface NamedTag<Tag extends string> {
  _id: Tag;
  name: string;
  zhName?: string;
  aliases?: string[];
}

/** The text as a list of characters, where each word starts in it, and where each word ends. */
interface Folded {
  chars: string[];
  starts: number[];
  ends: Set<number>;
}

/** How close one name is; lower is closer in each field, compared in order. */
interface Closeness {
  edits: number;
  /** 0 when the match ends where a word ends, 1 when it stops partway into a longer word. */
  partial: number;
  /** 0 when the match starts the name, 1 when it starts a later word. */
  later: number;
}

const letterOrDigit = /[\p{L}\p{M}\p{N}]/u;
const apostrophe = /['\u2019]/u;
const accents = /[\u0300-\u036f]/gu;

function fold(text: string): Folded {
  const chars: string[] = [];
  const starts: number[] = [];
  const ends = new Set<number>();
  let atBoundary = true;
  // Only Latin-style accents are removed, so a Japanese voiced mark (゛) still tells two kana apart.
  for (const char of text.normalize("NFKC").normalize("NFD").replace(accents, "").normalize("NFC").toLowerCase()) {
    // "Journey's" is one word, not "Journey" and "s".
    if (apostrophe.test(char)) continue;
    if (!letterOrDigit.test(char)) {
      if (!atBoundary) ends.add(chars.length);
      atBoundary = true;
      continue;
    }
    if (atBoundary) starts.push(chars.length);
    chars.push(char);
    atBoundary = false;
  }
  ends.add(chars.length);
  return { chars, starts, ends };
}

/** Edits allowed for folded text of this length, or null when it is too short to match loosely. */
function allowedEdits(length: number): { whole: number; partial: number } | null {
  if (length < 3) return null;
  return {
    whole: length === 3 ? 0 : length <= 7 ? 1 : 2,
    partial: length <= 5 ? 0 : length <= 9 ? 1 : 2,
  };
}

/**
 * The fewest edits that turn `query` into the part of `name` that begins at `from` and ends either
 * where a word ends or partway into a word, within the allowed edits for each. Swapping two neighbors
 * counts as one edit (optimal string alignment distance).
 */
function editsFrom(query: string[], name: Folded, from: number, allowed: { whole: number; partial: number }) {
  const target = name.chars;
  const first = target[from];
  const swappedStart = query.length > 1 && first === query[1] && target[from + 1] === query[0];
  if (first !== query[0] && !swappedStart) return null;

  const width = query.length;
  const limit = Math.max(allowed.whole, allowed.partial);
  const end = Math.min(target.length, from + width + limit);
  let before: number[] = [];
  let previous = Array.from({ length: width + 1 }, (_, index) => index);
  let whole = Infinity;
  let partial = Infinity;
  for (let column = from; column < end; column += 1) {
    const length = column - from + 1;
    const current = [length];
    let columnBest = length;
    for (let row = 1; row <= width; row += 1) {
      const same = query[row - 1] === target[column];
      let cost = Math.min(previous[row]! + 1, current[row - 1]! + 1, previous[row - 1]! + (same ? 0 : 1));
      if (row > 1 && length > 1 && query[row - 1] === target[column - 1] && query[row - 2] === target[column]) {
        cost = Math.min(cost, before[row - 2]! + 1);
      }
      current.push(cost);
      columnBest = Math.min(columnBest, cost);
    }
    if (name.ends.has(column + 1)) whole = Math.min(whole, current[width]!);
    else partial = Math.min(partial, current[width]!);
    // Every later cell builds on this column, so once all of it is over the limit nothing can improve.
    if (columnBest > limit) break;
    before = previous;
    previous = current;
  }
  const options: Array<Omit<Closeness, "later">> = [];
  if (whole <= allowed.whole) options.push({ edits: whole, partial: 0 });
  if (partial <= allowed.partial) options.push({ edits: partial, partial: 1 });
  return options.sort((left, right) => left.edits - right.edits || left.partial - right.partial)[0] ?? null;
}

function compareCloseness(left: Closeness, right: Closeness): number {
  return left.edits - right.edits || left.partial - right.partial || left.later - right.later;
}

/** How close a name is at its closest word, or null when no word is close enough. */
function closeness(query: string[], name: string, allowed: { whole: number; partial: number }): Closeness | null {
  const folded = fold(name);
  let found: Closeness | null = null;
  for (const start of folded.starts) {
    const match = editsFrom(query, folded, start, allowed);
    if (!match) continue;
    const rank = { ...match, later: start === 0 ? 0 : 1 };
    if (!found || compareCloseness(rank, found) < 0) found = rank;
  }
  return found;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Adds close matches after `strict` until there are `limit` rows. `load` reads the other tags, given
 * the ones already answered; it is not called when the text is too short or no place is free.
 */
export async function withCloseNames<Tag extends string>(
  text: string,
  limit: number,
  strict: Array<{ tag: Tag; name: string }>,
  load: (answered: Tag[]) => Promise<Array<NamedTag<Tag>>>,
): Promise<Array<{ tag: Tag; name: string }>> {
  const query = fold(text).chars;
  const allowed = allowedEdits(query.length);
  if (allowed === null || strict.length >= limit) return strict;

  const close: Array<Closeness & { tag: Tag; name: string }> = [];
  for (const { _id, name, zhName, aliases = [] } of await load(strict.map(({ tag }) => tag))) {
    const own = closeness(query, name, allowed);
    let best: (Closeness & { name: string }) | null = own && { ...own, name };
    for (const candidate of zhName ? [...aliases, zhName] : aliases) {
      const rank = closeness(query, candidate, allowed);
      if (rank && (!best || compareCloseness(rank, best) < 0)) best = { ...rank, name: candidate };
    }
    // The tag's own name answers when one of its words is as close as the closest other name,
    // so "Lufy" finds "Monkey D. Luffy" under that name and not under another name that is one letter off.
    if (best && own && own.edits === best.edits && own.partial === best.partial) best.name = name;
    if (best) close.push({ ...best, tag: _id });
  }
  close.sort((left, right) =>
    compareCloseness(left, right) ||
    compareText(left.name.toLowerCase(), right.name.toLowerCase()) ||
    compareText(left.name, right.name) ||
    compareText(left.tag, right.tag));
  return [...strict, ...close.slice(0, limit - strict.length).map(({ tag, name }) => ({ tag, name }))];
}
