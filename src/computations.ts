/**
 * Small pure calculations the reactions use. A computation reads only its inputs: no state, no clock.
 * Each one is declared in the design document of the composition that uses it.
 */
import { sourcedTagId, type Tag } from "./concepts/Tagging/Tagging.ts";
import { matchingCuratedCharacters, normalizeCharacterName, pairingNameParts, resolvePairing, suggestPairings } from "./pairings.ts";
import { characters as starterCharacters } from "./seed/vocabulary.ts";

/** The most tags one search may ask for. The request validator and the search rule both use it. */
export const mostSearchedTags = 10;

/** Existing requests and matches keep their status when either person closes discovery. */
export function connectionCardStatus({ viewer, other, listed, displayed, relationship }: {
  viewer: string; other: string; listed: boolean; displayed: string | null; relationship: string;
}) {
  if (viewer === other) return "unavailable";
  if (relationship !== "available") return relationship;
  if (!listed) return "unavailable";
  return displayed ? "available" : "needs-bio";
}

/** The tags a search asks for, each once, in the order first given. */
export function searchedTags({ tags }: { tags: Tag[] }): Tag[] {
  return [...new Set(tags)];
}

/**
 * The searched tag at one position. `found` is false when the search has fewer tags than that.
 * The search rule asks for positions 0 to mostSearchedTags - 1, which is how it visits every searched tag.
 */
export function searchedTagAt({ tags, at }: { tags: Tag[]; at: number }): { found: boolean; tag: Tag | null } {
  const tag = tags[at];
  return tag === undefined ? { found: false, tag: null } : { found: true, tag };
}

type CharacterMatch = { tag: Tag; name: string; zhName?: string; aliases: string[] };

export function pairingLookupNames({ text, characters }: { text?: string; characters?: string[] }) {
  const names = characters === undefined ? pairingNameParts(text ?? "") : characters.map(normalizeCharacterName);
  return { names, curatedNames: matchingCuratedCharacters(names) };
}

/** Keep seeded pairing names in catalog order, followed by imports in a stable name order. */
function availableCharacters(matches: CharacterMatch[]) {
  const curated = new Map(matches.filter(({ tag }) => !tag.startsWith("source:")).map(({ name, tag }) => [name, tag]));
  const available = starterCharacters.flatMap((character) => {
    const tag = curated.get(character.name);
    return tag ? [{ ...character, tag }] : [];
  });
  const imported = matches
    .filter(({ tag }) => tag.startsWith("source:wikidata-character:"))
    .sort((left, right) => left.name < right.name ? -1 : left.name > right.name ? 1 : 0);
  return [...available, ...imported.map(({ name, tag, aliases, zhName }) => ({ name, tag, zhName, alsoCalled: aliases, under: [] }))];
}

export function pairingChoices({ text, matches }: { text: string; matches: CharacterMatch[] }) {
  return suggestPairings(text, availableCharacters(matches)).map(({ name, characters, zhName }) => ({ name, characters, ...(zhName ? { zhName } : {}) }));
}

export function pairingDetails({ characters, matches }: { characters: string[]; matches: CharacterMatch[] }) {
  const catalog = availableCharacters(matches);
  const pairing = resolvePairing(characters, catalog);
  const [firstName, secondName] = pairing?.characters ?? [];
  const first = catalog.find(({ name }) => name === firstName);
  const second = catalog.find(({ name }) => name === secondName);
  return {
    found: Boolean(pairing && first && second),
    first: first?.tag ?? null,
    second: second?.tag ?? null,
    firstFandom: first?.under?.[0] ?? null,
    secondFandom: second?.under?.[0] ?? null,
    name: pairing?.name ?? "",
    zhName: pairing?.zhName ?? null,
    aliases: pairing?.aliases ?? [],
  };
}

export function pairingTagSource({ first, second, existing }: { first: Tag; second: Tag; existing: Tag | null }) {
  const source = `pairing:${[first, second].sort().join(":")}`;
  return { source, tag: existing ?? sourcedTagId(source), parents: [first, second] };
}
