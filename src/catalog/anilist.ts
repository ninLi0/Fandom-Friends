/**
 * Official art for anime, manga, and their characters, linked from AniList (https://anilist.co).
 *
 * AniList's public GraphQL API needs no key. The images stay on AniList's image host; the app keeps only the
 * link, the entry's page, and the credit. AniList limits each address to a few requests a minute, so one search
 * is one request (three aliased pages: anime, manga, characters), a lookup is one request, and none is retried.
 */
import type { CatalogPicture } from "./commons.ts";
import { aniListCredit, isAniListPicture, isAniListTitle, type PictureChoice } from "./picture.ts";

type Fetch = (url: URL, init: RequestInit) => Promise<Response>;
type SearchOptions = { fetch?: Fetch; userAgent?: string; signal?: AbortSignal };

/** The kinds of AniList entry the picker shows, by the name each has in a title and on anilist.co. */
export type AniListKind = "anime" | "manga" | "character";

const endpoint = "https://graphql.anilist.co";
const defaultUserAgent = "FandomFriends/0.1 (https://github.com/ninLi0/Fandom-Friends)";
const requestTimeoutMs = 5_000;
/** Each of the three lists returns at most this many, so a search shows at most twelve pictures. */
const perKind = 4;

const mediaFields = "id type isAdult siteUrl title { english romaji } coverImage { large }";
// A character has no adult flag of its own; the flag of its best-known work stands in for it.
const characterFields = "id siteUrl name { full } image { large } media(perPage: 1, sort: POPULARITY_DESC) { nodes { isAdult } }";

export const searchQuery = `query ($search: String) {
  anime: Page(perPage: ${perKind}) { media(search: $search, type: ANIME, isAdult: false) { ${mediaFields} } }
  manga: Page(perPage: ${perKind}) { media(search: $search, type: MANGA, isAdult: false) { ${mediaFields} } }
  characters: Page(perPage: ${perKind}) { characters(search: $search) { ${characterFields} } }
}`;
const mediaQuery = `query ($id: Int) { Media(id: $id) { ${mediaFields} } }`;
const characterQuery = `query ($id: Int) { Character(id: $id) { ${characterFields} } }`;

type Entry = {
  id?: unknown;
  type?: unknown;
  isAdult?: unknown;
  siteUrl?: unknown;
  title?: { english?: unknown; romaji?: unknown } | null;
  name?: { full?: unknown } | null;
  coverImage?: { large?: unknown } | null;
  image?: { large?: unknown } | null;
  media?: { nodes?: { isAdult?: unknown }[] } | null;
};

function isAdult(kind: AniListKind, entry: Entry): boolean {
  return kind === "character" ? entry.media?.nodes?.[0]?.isAdult === true : entry.isAdult !== false;
}

function plain(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/gu, " ").replace(/\s+/gu, " ").trim() : "";
}

/** What the picture shows: a work's English title, else its romanized one, with its kind; a character's name. */
function labelOf(kind: AniListKind, entry: Entry): string | undefined {
  const name = kind === "character" ? plain(entry.name?.full) : plain(entry.title?.english) || plain(entry.title?.romaji);
  if (!name) return undefined;
  const suffix = kind === "character" ? "" : ` (${kind})`;
  return `${name.slice(0, 200 - suffix.length).toWellFormed()}${suffix}`;
}

/** Reads one AniList entry as a picture, or nothing when it is adult, of another kind, or has no usable image. */
export function aniListArtwork(kind: AniListKind, value: unknown): PictureChoice | undefined {
  if (!value || typeof value !== "object") return undefined;
  const entry = value as Entry;
  if (typeof entry.id !== "number" || !Number.isSafeInteger(entry.id) || entry.id <= 0 || isAdult(kind, entry)) return undefined;
  if (kind !== "character" && entry.type !== kind.toUpperCase()) return undefined;
  const image = (kind === "character" ? entry.image : entry.coverImage)?.large;
  const page = typeof entry.siteUrl === "string" ? URL.parse(entry.siteUrl) : null;
  const title = `AniList:${kind}/${entry.id}`;
  // The page AniList names when it is this entry's own page; otherwise the entry's address.
  const [, pageKind, pageId] = page?.pathname.match(/^\/([a-z]+)\/(\d+)(?:\/[^/]*)?$/u) ?? [];
  const sourceUrl = page?.origin === "https://anilist.co" && pageKind === kind && pageId === String(entry.id) &&
      !page.search && !page.hash
    ? page.href
    : `https://anilist.co/${kind}/${entry.id}`;
  const picture: CatalogPicture = { url: typeof image === "string" ? image : "", sourceUrl, credit: aniListCredit };
  if (!isAniListTitle(title) || !isAniListPicture(picture)) return undefined;
  const label = labelOf(kind, entry);
  return label ? { title, label, picture } : { title, picture };
}

async function ask(query: string, variables: Record<string, unknown>, request: Fetch, userAgent: string, signal: AbortSignal) {
  const response = await request(new URL(endpoint), {
    method: "POST",
    headers: { "User-Agent": userAgent, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    signal,
  });
  const reply = await response.json().catch(() => null) as { data?: Record<string, unknown> | null; errors?: unknown } | null;
  return { status: response.status, data: reply && typeof reply === "object" ? reply.data ?? undefined : undefined };
}

/** Reads AniList's answer to `searchQuery`: up to four anime, four manga, and four characters, interleaved. */
export function aniListSearchResults(data: unknown): PictureChoice[] {
  const pages = (data && typeof data === "object" ? data : {}) as Record<string, Record<string, unknown> | null | undefined>;
  const lists: [AniListKind, unknown][] = [
    ["anime", pages.anime?.media],
    ["manga", pages.manga?.media],
    ["character", pages.characters?.characters],
  ];
  const found = lists.map(([kind, entries]) =>
    (Array.isArray(entries) ? entries.slice(0, perKind) : []).flatMap((entry) => aniListArtwork(kind, entry) ?? []));
  // Alternate the kinds so a common name shows its anime, its manga, and its characters near the top.
  const results: PictureChoice[] = [];
  for (let rank = 0; rank < perKind; rank++) for (const list of found) if (list[rank]) results.push(list[rank]);
  return results;
}

/** Searches AniList's anime, manga, and characters for the text in one request. Fails when AniList does not answer. */
export async function searchAniListPictures(
  text: string,
  { fetch: request = fetch, userAgent = defaultUserAgent, signal = AbortSignal.timeout(requestTimeoutMs) }: SearchOptions = {},
): Promise<PictureChoice[]> {
  const search = text.trim();
  if (!search) return [];
  const { status, data } = await ask(searchQuery, { search }, request, userAgent, signal);
  if (status !== 200 || !data) throw new Error(`AniList could not be searched (HTTP ${status}).`);
  return aniListSearchResults(data);
}

/** Looks up a chosen AniList entry again by its id before saving its picture. One request. */
export async function verifyAniListPicture(
  title: string,
  { fetch: request = fetch, userAgent = defaultUserAgent, signal = AbortSignal.timeout(requestTimeoutMs) }: SearchOptions = {},
): Promise<CatalogPicture | undefined> {
  if (!isAniListTitle(title)) return undefined;
  const [kind, id] = title.slice("AniList:".length).split("/") as [AniListKind, string];
  const character = kind === "character";
  const { status, data } = await ask(character ? characterQuery : mediaQuery, { id: Number(id) }, request, userAgent, signal);
  // AniList answers 404 for an entry that no longer exists. Anything else is AniList being unavailable.
  if (status === 404) return undefined;
  if (status !== 200 || !data) throw new Error(`AniList could not be reached (HTTP ${status}).`);
  const artwork = aniListArtwork(kind, data[character ? "Character" : "Media"]);
  return artwork?.title === title ? artwork.picture : undefined;
}
