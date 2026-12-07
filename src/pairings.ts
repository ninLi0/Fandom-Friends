import { characters as seedCharacters, type SeedCharacter } from "./seed/vocabulary.ts";

export type PairingCandidate = {
  name: string;
  zhName?: string;
  characters: string[];
  aliases: string[];
};

const maxSuggestions = 6;
const maxSearchLength = 200;

function withoutLatinAccents(value: string): string {
  return value.normalize("NFD").replace(/(\p{Script=Latin})\p{M}+/gu, "$1").normalize("NFC");
}

export function normalizeCharacterName(value: string): string {
  return withoutLatinAccents(value.normalize("NFKC")).trim().replace(/\s+/gu, " ").toLowerCase();
}

function namesOf(character: SeedCharacter) {
  return new Set([character.pairingName ?? character.name, character.name, ...(character.zhName ? [character.zhName] : []), ...(character.alsoCalled ?? [])]);
}

/** Index the characters and their names once, without storing possible pairings. */
function indexCharacters(catalog: readonly SeedCharacter[]) {
  const byName = new Map<string, number>();
  const bySearchName = new Map<string, number[]>();
  for (const [index, character] of catalog.entries()) {
    byName.set(character.name, index);
    const aliases = new Set(Array.from(namesOf(character), normalizeCharacterName));
    for (const alias of aliases) {
      const matches = bySearchName.get(alias) ?? [];
      matches.push(index);
      bySearchName.set(alias, matches);
    }
  }
  return { byName, bySearchName };
}

const seedIndex = indexCharacters(seedCharacters);

/** Try each boundary, including spaces within multiword character names. */
function pairingSplits(text: string): [string, string][] {
  if (text.length > maxSearchLength) return [];
  const query = normalizeCharacterName(text);
  const splits: [string, string][] = [];
  for (const { 0: separator, index } of query.matchAll(/[/×]|(?<= )x(?= )| /gu)) {
    const left = query.slice(0, index).trim();
    const right = query.slice(index + separator.length).trim();
    if (left && right) splits.push([left, right]);
  }
  return splits;
}

/** Look up complete names on either side of a possible pairing separator. */
export function pairingNameParts(text: string): string[] {
  return [...new Set(pairingSplits(text).flat())];
}

export function matchingCuratedCharacters(names: readonly string[]): string[] {
  const indexes = new Set(names.flatMap((name) => seedIndex.bySearchName.get(name) ?? []));
  return [...indexes].map((index) => seedCharacters[index]!.name);
}

function makeCandidate(first: SeedCharacter, second: SeedCharacter): PairingCandidate {
  const name = `${first.pairingName ?? first.name}/${second.pairingName ?? second.name}`;
  return {
    name,
    ...(first.zhName || second.zhName ? {
      zhName: [first, second].map(character => character.zhName ?? character.pairingName ?? character.name).join("/"),
    } : {}),
    characters: [first.name, second.name],
    // Suggestions only use the name and characters. Build searchable variants when saving the tag.
    get aliases() {
      const aliases = new Set<string>();
      const rightNames = namesOf(second);
      for (const left of namesOf(first)) {
        for (const right of rightNames) {
          for (const separator of ["/", " × ", " ", " x "]) {
            const forward = `${left}${separator}${right}`;
            const reverse = `${right}${separator}${left}`;
            aliases.add(forward).add(reverse).add(withoutLatinAccents(forward)).add(withoutLatinAccents(reverse));
          }
        }
      }
      aliases.delete(name);
      return [...aliases];
    },
  };
}

export function suggestPairings(text: string, catalog: readonly SeedCharacter[] = seedCharacters): PairingCandidate[] {
  const splits = pairingSplits(text);
  if (splits.length === 0) return [];
  const { bySearchName } = catalog === seedCharacters ? seedIndex : indexCharacters(catalog);
  const candidates = new Map<string, PairingCandidate>();

  for (const [leftName, rightName] of splits) {
    const lefts = bySearchName.get(leftName);
    const rights = bySearchName.get(rightName);
    if (!lefts || !rights) continue;
    for (const left of lefts) {
      for (const right of rights) {
        const first = Math.min(left, right);
        const second = Math.max(left, right);
        const key = `${first}/${second}`;
        if (first === second || candidates.has(key)) continue;
        candidates.set(key, makeCandidate(catalog[first]!, catalog[second]!));
        if (candidates.size === maxSuggestions) return [...candidates.values()];
      }
    }
  }
  return [...candidates.values()];
}

/** Validate the two exact canonical character names returned by a suggestion. */
export function resolvePairing(characters: string[], catalog: readonly SeedCharacter[] = seedCharacters): PairingCandidate | undefined {
  if (characters.length !== 2) return undefined;
  const { byName } = catalog === seedCharacters ? seedIndex : indexCharacters(catalog);
  const left = byName.get(characters[0]!);
  const right = byName.get(characters[1]!);
  if (left === undefined || right === undefined || left === right) return undefined;
  const first = catalog[Math.min(left, right)]!;
  const second = catalog[Math.max(left, right)]!;
  return makeCandidate(first, second);
}
