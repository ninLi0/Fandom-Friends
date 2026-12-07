/**
 * Pure calculations over the whole tag list, for the moderators' page and the tag review.
 * Each reads only its inputs (no state, no clock), and each is declared in design/compositions/Moderation.md.
 *
 * The list comes from three bulk reads: every tag (Tagging._catalog), every placement (Grouping._placements),
 * and every link between other names and their main tag (Synonymizing._links). A few thousand tags fit in
 * memory easily, so joining them here is simpler and faster than one query per tag.
 */
import type { Tag } from "../concepts/Tagging/Tagging.ts";
import { normalizeCharacterName } from "../pairings.ts";
import { interestsGroup } from "../seed/offered.ts";
import { characters as starterCharacters } from "../seed/vocabulary.ts";
import type { ReviewEntry, ReviewReference } from "./reviewer.ts";

export interface CatalogTag {
  tag: Tag;
  zhName?: string;
  name: string;
  aliases: string[];
  source: string | null;
  qualifier: string | null;
  uses: number;
}

export interface Placement {
  item: Tag;
  parent: Tag;
}

export interface Link {
  item: Tag;
  canonical: Tag;
}

export type TagKind = "fandom" | "character" | "pairing" | "interest";

/**
 * The changes a suggestion can propose. A move gives a tag a new only parent; a place adds a parent and keeps
 * the ones it has, for a character that belongs to two works.
 */
export const changeKinds = ["merge", "name", "move", "place", "rename", "retire"] as const;
export type ChangeKind = (typeof changeKinds)[number];

/** Tags on one page of the moderators' list. */
export const tagPageSize = 25;
/** Main tags one review run reads. The reviewer gets them in batches (see src/assembly.ts). */
export const entriesPerRun = 600;
/** Tags a review may point to without reviewing them, such as the fandom a character belongs under. */
const mostReferences = 1500;

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Name ignoring case, then name, then identity: the order of every tag list in the app. */
function byName(left: { tag: Tag; name: string }, right: { tag: Tag; name: string }): number {
  return compareText(left.name.toLowerCase(), right.name.toLowerCase()) || compareText(left.name, right.name) ||
    compareText(left.tag, right.tag);
}

/** A name as people compare names: case and width ignored. */
function folded(name: string): string {
  return name.normalize("NFKC").toLowerCase();
}

/** Whether a tag name is one Tagging accepts. */
function acceptableName(name: string): boolean {
  return name.trim().length > 0 && name.length <= 64;
}

/** The tag list read once, with each tag's main tag, other names, parents, children, and kind. */
class Vocabulary {
  readonly byId = new Map<Tag, CatalogTag>();
  /** Each known other name's main tag. A main tag is not a key. */
  readonly mainOf = new Map<Tag, Tag>();
  readonly othersOf = new Map<Tag, CatalogTag[]>();
  /** Direct parents of each main tag, as main tags. */
  readonly parentsOf = new Map<Tag, Tag[]>();
  readonly childrenOf = new Map<Tag, Tag[]>();
  readonly #kinds = new Map<Tag, TagKind>();
  /** The tags whose kind is being worked out, so a stored cycle of placements still ends. */
  readonly #deciding = new Set<Tag>();
  readonly #interests: Tag | undefined;

  constructor(tags: CatalogTag[], placements: Placement[], links: Link[]) {
    for (const tag of tags) this.byId.set(tag.tag, tag);
    // A link or placement that names a tag no longer in the list is left out, as every page leaves it out.
    for (const { item, canonical } of links) {
      if (!this.byId.has(item) || !this.byId.has(canonical) || item === canonical) continue;
      this.mainOf.set(item, canonical);
    }
    for (const [item, canonical] of this.mainOf) {
      const others = this.othersOf.get(canonical) ?? [];
      others.push(this.byId.get(item)!);
      this.othersOf.set(canonical, others);
    }
    for (const others of this.othersOf.values()) others.sort(byName);
    for (const { item, parent } of placements) {
      if (!this.isMain(item) || !this.byId.has(parent)) continue;
      const main = this.main(parent);
      if (main === item) continue;
      const parents = this.parentsOf.get(item) ?? [];
      if (parents.includes(main)) continue;
      parents.push(main);
      this.parentsOf.set(item, parents);
      const children = this.childrenOf.get(main) ?? [];
      children.push(item);
      this.childrenOf.set(main, children);
    }
    this.#interests = tags.find(({ tag, name, source }) => name === interestsGroup && source === null && this.isMain(tag))?.tag;
  }

  isMain(tag: Tag): boolean {
    return this.byId.has(tag) && !this.mainOf.has(tag);
  }

  main(tag: Tag): Tag {
    return this.mainOf.get(tag) ?? tag;
  }

  mains(): CatalogTag[] {
    return [...this.byId.values()].filter(({ tag }) => this.isMain(tag)).sort(byName);
  }

  parents(tag: Tag): Tag[] {
    return this.parentsOf.get(tag) ?? [];
  }

  /** Every main tag above `tag`, at any depth. Each is visited once, so a stored cycle still ends. */
  above(tag: Tag): Set<Tag> {
    const reached = new Set<Tag>();
    const waiting = [...this.parents(tag)];
    for (let current = waiting.pop(); current !== undefined; current = waiting.pop()) {
      if (current === tag || reached.has(current)) continue;
      reached.add(current);
      waiting.push(...this.parents(current));
    }
    return reached;
  }

  /**
   * What a tag is. Its source says so for an imported tag. A hand-built tag is an interest when it is the
   * Interests tag or lies under it, and a fandom when it lies under nothing. Under one tag, or only under
   * fandoms (a character in two works), it is a character; under two tags that are not all fandoms, such as
   * two characters, it is a pairing. Another name has its main tag's kind.
   */
  kind(tag: Tag): TagKind {
    const main = this.main(tag);
    const known = this.#kinds.get(main);
    if (known) return known;
    // Met again while deciding its own kind: the placements loop. Answer without remembering the answer.
    if (this.#deciding.has(main)) return "character";
    this.#deciding.add(main);
    const source = this.byId.get(main)?.source ?? null;
    const parents = this.parents(main);
    const kind: TagKind =
      source?.startsWith("pairing:") ? "pairing"
      : source?.startsWith("wikidata-character:") ? "character"
      : source?.startsWith("wikidata:") ? "fandom"
      : this.#interests !== undefined && (main === this.#interests || this.above(main).has(this.#interests)) ? "interest"
      : parents.length === 0 ? "fandom"
      : parents.length >= 2 && parents.some((parent) => this.kind(parent) !== "fandom") ? "pairing"
      : "character";
    this.#deciding.delete(main);
    this.#kinds.set(main, kind);
    return kind;
  }

  /** Other names of a main tag: the tags linked to it, then the alternate names stored on it. */
  otherNames(tag: Tag): Array<{ tag: Tag | null; name: string }> {
    return [
      ...(this.othersOf.get(tag) ?? []).map(({ tag: other, name }) => ({ tag: other, name })),
      ...(this.byId.get(tag)?.aliases ?? []).map((name) => ({ tag: null, name })),
    ];
  }

  /** A tag other than `except` already called `name`, ignoring case, as Tagging decides it. */
  nameTaken(name: string, except?: Tag): boolean {
    const wanted = folded(name);
    for (const { tag, name: existing } of this.byId.values()) {
      if (tag !== except && folded(existing) === wanted) return true;
    }
    return false;
  }
}

export function mayNameCharacterAndFandom({ text }: { text: string }) {
  return { qualified: normalizeCharacterName(text).includes(" ") };
}

const starterShortNames = new Map(starterCharacters.flatMap(({ name, pairingName }) => pairingName ? [[name, pairingName]] : []));

/** Find characters with the requested name under a fandom with the requested title. */
export function qualifiedCharacterTags({ tags, placements, links, text, limit }: {
  tags: CatalogTag[];
  placements: Placement[];
  links: Link[];
  text: string;
  limit: number | null;
}) {
  const query = normalizeCharacterName(text);
  const fandomsByCharacterName = new Map<string, string>();
  for (const { index } of query.matchAll(/ /gu)) {
    fandomsByCharacterName.set(query.slice(0, index), query.slice(index + 1));
  }
  const vocabulary = new Vocabulary(tags, placements, links);
  const namesOf = ({ tag, name, zhName }: CatalogTag) =>
    [name, zhName, ...vocabulary.otherNames(tag).map(({ name }) => name)].flatMap((label) => label ? [normalizeCharacterName(label)] : []);
  const matches = [];
  for (const character of vocabulary.mains()) {
    const parentIds = vocabulary.parents(character.tag);
    if (!parentIds.length || vocabulary.kind(character.tag) !== "character") continue;
    const names = namesOf(character);
    const shortName = character.source === null ? starterShortNames.get(character.name) : undefined;
    if (shortName) names.push(normalizeCharacterName(shortName));
    const requestedFandoms = new Set(names.flatMap((name) => fandomsByCharacterName.get(name) ?? []));
    if (!requestedFandoms.size) continue;
    const matchesFandom = parentIds.some((id) => {
      const parent = vocabulary.byId.get(id);
      return parent && vocabulary.kind(id) === "fandom" && namesOf(parent).some((name) => requestedFandoms.has(name));
    });
    if (matchesFandom) {
      const { tag, name, zhName } = character;
      matches.push({ tag, name, main: tag, mainName: name, zhName: zhName ?? null });
      if (matches.length === limit) break;
    }
  }
  return { found: matches.length > 0, matches };
}

/** What the moderators' list shows for one main tag. */
export interface ListedTag {
  tag: Tag;
  zhName?: string;
  name: string;
  kind: TagKind;
  otherNames: Array<{ tag: Tag | null; name: string }>;
  parents: Array<{ tag: Tag; name: string; zhName?: string }>;
  /** How many tags lie directly under it. */
  members: number;
  source: string | null;
  qualifier: string | null;
  /** How many saved bios have it, under any of its names. */
  bios: number;
}

/**
 * One page of the main tags whose name, other names, source, or qualifier contains the text, ignoring case.
 * Empty text lists every main tag.
 */
export function tagReviewList({ tags, placements, links, text, offset }: {
  tags: CatalogTag[];
  placements: Placement[];
  links: Link[];
  text: string;
  offset: number;
}): { tags: ListedTag[]; total: number; offset: number; more: boolean } {
  const vocabulary = new Vocabulary(tags, placements, links);
  const wanted = folded(text.trim());
  const matching = vocabulary.mains().filter((main) => {
    if (wanted === "") return true;
    const words = [main.name, main.zhName ?? "", main.source ?? "", main.qualifier ?? "", ...vocabulary.otherNames(main.tag).map(({ name }) => name)];
    return words.some((word) => folded(word).includes(wanted));
  });
  const page = matching.slice(offset, offset + tagPageSize).map((main): ListedTag => ({
    tag: main.tag,
    name: main.name,
    ...(main.zhName ? { zhName: main.zhName } : {}),
    kind: vocabulary.kind(main.tag),
    otherNames: vocabulary.otherNames(main.tag),
    parents: vocabulary.parents(main.tag)
      .map((tag) => {
        const { name, zhName } = vocabulary.byId.get(tag)!;
        return { tag, name, ...(zhName ? { zhName } : {}) };
      })
      .sort(byName),
    members: vocabulary.childrenOf.get(main.tag)?.length ?? 0,
    source: main.source,
    qualifier: main.qualifier,
    bios: main.uses + (vocabulary.othersOf.get(main.tag) ?? []).reduce((sum, other) => sum + other.uses, 0),
  }));
  return { tags: page, total: matching.length, offset, more: offset + tagPageSize < matching.length };
}

/** The key that orders main tags for review. A run starts after the last key the previous run reached. */
function reviewKey({ tag, name }: CatalogTag): string {
  return `${name.toLowerCase()}\u0000${tag}`;
}

/**
 * The main tags the next review reads, in name order after `after`, starting over from the first when the
 * previous run reached the end. Each comes with only what describes the tag: its names, kind, parents,
 * source, and qualifier. Nothing about the people who use it is included.
 * `references` are the fandoms, top-level interests, and parents a finding may point to, whether or not this
 * run also reviews them.
 */
export function reviewVocabulary({ tags, placements, links, after }: {
  tags: CatalogTag[];
  placements: Placement[];
  links: Link[];
  after: string | null;
}): { entries: ReviewEntry<Tag>[]; references: ReviewReference<Tag>[] } {
  const vocabulary = new Vocabulary(tags, placements, links);
  const ordered = vocabulary.mains().map((main) => ({ main, key: reviewKey(main) }))
    .sort((left, right) => compareText(left.key, right.key));
  let start = after === null ? 0 : ordered.findIndex(({ key }) => key > after);
  if (start < 0) start = 0;
  const chosen = ordered.slice(start, start + entriesPerRun);
  const entries = chosen.map(({ main, key }): ReviewEntry<Tag> => ({
    subject: main.tag,
    key,
    name: main.name,
    kind: vocabulary.kind(main.tag),
    otherNames: vocabulary.otherNames(main.tag).map(({ name }) => name),
    parents: vocabulary.parents(main.tag),
    source: main.source,
    qualifier: main.qualifier,
  }));
  const pointedTo = new Set<Tag>(entries.flatMap(({ parents }) => parents));
  for (const main of vocabulary.mains()) {
    const kind = vocabulary.kind(main.tag);
    if (kind === "fandom" || (kind === "interest" && vocabulary.parents(main.tag).length === 0)) pointedTo.add(main.tag);
  }
  // Tags this run reviews stay in the list: the reviewer gets the run in batches and sees only one batch's
  // entries at a time, so a character's fandom that sits in another batch must still be listed for it.
  const references = [...pointedTo]
    .map((tag) => vocabulary.byId.get(tag)!)
    .sort(byName)
    .slice(0, mostReferences)
    .map(({ tag, name }) => ({ subject: tag, name, kind: vocabulary.kind(tag) }));
  return { entries, references };
}

/**
 * Whether a proposed change can still be made and would change something. A finding that fails this is
 * dropped instead of becoming a suggestion:
 * - merge: both are main tags of the same kind, and they differ;
 * - name: the main tag gets an other name no tag has yet;
 * - move: a main tag that is not a pairing gets a different only parent, which does not lie under it;
 * - place: a main tag that is not a pairing also goes under another main tag, which it does not already lie
 *   under at any depth and which does not lie under it;
 * - rename: a tag gets a different, acceptable name that no other tag has;
 * - retire: the tag exists and no main tag lies under it, since the server refuses to retire one that has some.
 */
export function proposalCheck({ kind, subject, other, value, reason, tags, placements, links }: {
  kind: string;
  subject: Tag;
  other: Tag | null;
  value: string | null;
  reason: string;
  tags: CatalogTag[];
  placements: Placement[];
  links: Link[];
}): { valid: boolean } {
  const vocabulary = new Vocabulary(tags, placements, links);
  const valid = (() => {
    if (reason.trim() === "" || reason.length > 300 || !vocabulary.byId.has(subject)) return false;
    switch (kind) {
      case "merge":
        return value === null && other !== null && other !== subject && vocabulary.isMain(subject) &&
          vocabulary.isMain(other) && vocabulary.kind(subject) === vocabulary.kind(other);
      case "name":
        return other === null && value !== null && acceptableName(value) && vocabulary.isMain(subject) &&
          !vocabulary.nameTaken(value) && !vocabulary.otherNames(subject).some(({ name }) => folded(name) === folded(value));
      case "move": {
        if (value !== null || other === null || other === subject) return false;
        if (!vocabulary.isMain(subject) || !vocabulary.isMain(other) || vocabulary.kind(subject) === "pairing") return false;
        const parents = vocabulary.parents(subject);
        return parents.length <= 1 && parents[0] !== other && !vocabulary.above(other).has(subject);
      }
      case "place":
        return value === null && other !== null && other !== subject && vocabulary.isMain(subject) &&
          vocabulary.isMain(other) && vocabulary.kind(subject) !== "pairing" &&
          !vocabulary.above(subject).has(other) && !vocabulary.above(other).has(subject);
      case "rename":
        return other === null && value !== null && acceptableName(value) &&
          value !== vocabulary.byId.get(subject)!.name && !vocabulary.nameTaken(value, subject);
      case "retire":
        return other === null && value === null && (vocabulary.childrenOf.get(subject)?.length ?? 0) === 0;
      default:
        return false;
    }
  })();
  return { valid };
}
