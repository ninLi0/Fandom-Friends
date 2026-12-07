import { commonsFileTitle, commonsPictures, searchCommonsPictures, verifyCommonsPicture, type CatalogPicture } from "./commons.ts";
import { searchAniListPictures, verifyAniListPicture } from "./anilist.ts";
import { isAniListTitle, type PictureChoice, type PictureSource } from "./picture.ts";

export type { CatalogPicture } from "./commons.ts";

export type FandomCandidate = {
  id: string;
  name: string;
  zhName?: string;
  description: string;
  zhDescription?: string;
  aliases: string[];
  qualifier?: string;
  kind?: "fandom" | "character";
  fandomName?: string;
  picture?: CatalogPicture;
};

export interface FandomCatalog {
  search(text: string): Promise<FandomCandidate[]>;
  get(id: string): Promise<FandomCandidate | undefined>;
  /** Searches one picture source; Wikimedia Commons when none is named. */
  searchPictures?(text: string, source?: PictureSource): Promise<PictureChoice[]>;
  getPicture?(title: string): Promise<CatalogPicture | undefined>;
}

const endpoint = "https://www.wikidata.org/w/api.php";
const defaultUserAgent = "FandomFriends/0.1 (https://github.com/ninLi0/Fandom-Friends)";
const itemId = /^Q[1-9]\d{0,14}$/u;
const languages = ["en", "mul", "ja", "zh", "zh-hans", "zh-hant", "zh-cn", "zh-tw", "ko"];
const chineseLanguages = ["zh-hans", "zh-cn", "zh"];
export const wikidataLabelBatchSize = 50;
const candidateLimit = 6;
const lookupTimeoutMs = 5_000;
const imageTimeoutMs = 2_000;
const characterWorkProperties = ["P1441", "P1080", "P4584"]; // present in work, narrative universe, first appearance

// Wikidata's common instance-of (P31) values for media works and franchises.
const mediaTypes = new Map([
  ["Q196600", "Franchise"],
  ["Q11424", "Film"],
  ["Q202866", "Animated film"],
  ["Q20650540", "Anime film"],
  ["Q24862", "Short film"],
  ["Q506240", "Television film"],
  ["Q5398426", "Television series"],
  ["Q581714", "Animated series"],
  ["Q63952888", "Anime series"],
  ["Q1107", "Anime"],
  ["Q1047299", "Original net animation"],
  ["Q220898", "Original video animation"],
  ["Q526383", "Web series"],
  ["Q8274", "Manga"],
  ["Q21198342", "Manga series"],
  ["Q747381", "Light novel"],
  ["Q725377", "Graphic novel"],
  ["Q213369", "Webcomic"],
  ["Q8261", "Novel"],
  ["Q7725634", "Literary work"],
  ["Q47461344", "Written work"],
  ["Q2552040", "Web novel"],
  ["Q277759", "Book series"],
  ["Q571", "Book"],
  ["Q7889", "Video game"],
  ["Q7058673", "Video game series"],
  ["Q689445", "Visual novel"],
]);

const nonWorks = new Set([
  "Q5", // human
  "Q4167410", // disambiguation page
  "Q4167836", // Wikimedia category
  "Q13406463", // Wikimedia list article
  "Q21191270", // television series episode
  "Q3464665", // television series season
  "Q100269041", // anime television series season
]);

// Character types used by Wikidata's different media projects.
const characterTypes = new Set([
  "Q95074", // character
  "Q15632617", // fictional human
  "Q28020127", // fictional humanoid
  "Q15711870", // animated character
  "Q80447738", // anime character
  "Q87576284", // manga character
  "Q1114461", // comics character
  "Q3658341", // literary character
  "Q15773347", // film character
  "Q15773317", // television character
  "Q1062345", // player character
  "Q466466", // non-player character
]);

// More specific catalog types are sometimes recorded only in the short description.
const workDescription = /\b(?:films?(?: series)?|television (?:series|dramas?|miniseries)|web series|animated series|anime|manga|manhwa|manhua|(?:light |web |graphic |visual )?novels?|books?(?: series)?|webcomic|video games?(?: series)?|media franchise)\b/iu;
const nonWorkDescription = /\b(?:genres?|characters?|episodes?|seasons?|soundtracks?)\b/iu;
const nonCatalogDescription = /\b(?:disambiguation|wiki ?projects?|task force)\b|^list of\b/iu;
const characterDescription = /\b(?:(?:fictional|anime|manga|video game|literary|television|film|animated|comics|playable|titular) character|(?:character|protagonist|antagonist) (?:from|in|of))\b/iu;
const fandomInDescription = /\b(?:character|protagonist|antagonist) (?:from|in|of) (.+?)(?: (?:book|novel|manga|anime|television|film|video game) series| series| franchise)?$/iu;

type Term = { value?: string; language?: string; "source-language"?: string };
type StructuredValue = { id?: string; text?: string; time?: string; precision?: number };
type Statement = {
  rank?: string;
  mainsnak?: { datavalue?: { value?: StructuredValue | string } };
};
type Entity = {
  id?: string;
  missing?: unknown;
  labels?: Record<string, Term>;
  aliases?: Record<string, Term[]>;
  descriptions?: Record<string, Term>;
  claims?: Record<string, Statement[]>;
};
type ApiReply = {
  error?: unknown;
  search?: { id?: string }[];
  entities?: Record<string, Entity>;
};

function searchLanguages(text: string): string[] {
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return ["ja", "en"];
  if (/\p{Script=Hangul}/u.test(text)) return ["ko", "en"];
  if (/\p{Script=Han}/u.test(text)) return ["zh", "ja", "en"];
  return ["en"];
}

function statementValues(entity: Entity, property: string) {
  return (entity.claims?.[property] ?? [])
    .filter(({ rank }) => rank !== "deprecated")
    .flatMap(({ mainsnak }) => {
      const value = mainsnak?.datavalue?.value;
      return value && typeof value === "object" ? [value] : [];
    });
}

function pictureTitles(entity: Entity): string[] {
  return ["P18", "P154"].flatMap((property) => {
    const files = (entity.claims?.[property] ?? []).flatMap(({ rank, mainsnak }) => {
      const value = mainsnak?.datavalue?.value;
      const title = typeof value === "string" && rank !== "deprecated" ? commonsFileTitle(value) : undefined;
      return title ? [{ title, preferred: rank === "preferred" }] : [];
    });
    const found = files.find(({ preferred }) => preferred) ?? files[0];
    return found ? [found.title] : [];
  });
}

function releaseYear(entity: Entity): string | undefined {
  // Publication date, then start time, then inception when no release is recorded.
  for (const property of ["P577", "P580", "P571"]) {
    const years = statementValues(entity, property)
      .flatMap(({ time, precision }) => (precision ?? 0) >= 9 ? time?.match(/^\+0*(\d{4})-/u)?.[1] ?? [] : [])
      .sort();
    if (years[0]) return years[0];
  }
  return undefined;
}

function uniqueNames(names: (string | undefined)[]): string[] {
  const seen = new Set<string>();
  return names.flatMap((value) => {
    const name = value?.trim();
    if (!name) return [];
    const key = name.normalize("NFKC").toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    return [name];
  });
}

function entityNames(entity: Entity, titleProperty = "P1476"): string[] {
  const labels = languages.map((language) => {
    const term = entity.labels?.[language];
    return term && (!term.language || term.language === language) && !term["source-language"] ? term.value : undefined;
  });
  const titles = statementValues(entity, titleProperty).map(({ text }) => text);
  const aliases = languages.flatMap((language) => (entity.aliases?.[language] ?? []).map(({ value }) => value));
  return uniqueNames([labels[0], ...titles, ...labels.slice(1), ...aliases]);
}

function searchKey(value: string): string {
  return value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim();
}

const fandomKey = (title: string) => searchKey(title).replace(/^the /u, "");

function characterFandomSplits(query: string): { name: string; fandom: string }[] {
  const words = query.split(/\s+/u);
  // Try both short names and short fandoms without multiplying lookups for long queries.
  return words.slice(1).flatMap((_, i) => {
    const at = i + 1;
    return at <= 3 || words.length - at <= 3 ? [{ name: words.slice(0, at).join(" "), fandom: words.slice(at).join(" ") }] : [];
  });
}

function linkedWorks(entity: Entity): string[] {
  return characterWorkProperties.flatMap((property) => statementValues(entity, property)
    .flatMap(({ id }) => id && itemId.test(id) ? [id] : []));
}

function chineseTerm(terms: Record<string, Term> | undefined): string | undefined {
  for (const language of chineseLanguages) {
    const term = terms?.[language];
    if (!term) continue;
    // A Chinese script conversion is valid, but Wikidata can also fall back to English or mul.
    const source = term["source-language"] ?? term.language ?? language;
    if (!/^zh(?:-|$)/u.test(source)) continue;
    const label = term.value?.trim();
    if (label) return label.slice(0, 200).toWellFormed();
  }
  return undefined;
}

function candidateFor(entity: Entity | undefined): FandomCandidate | undefined {
  if (!entity?.id || !itemId.test(entity.id) || entity.missing !== undefined) return undefined;
  const types = statementValues(entity, "P31").flatMap(({ id }) => id ?? []);
  const structuredType = types.map((type) => mediaTypes.get(type)).find(Boolean);
  const description = entity.descriptions?.en?.value?.trim();
  if (types.some((type) => nonWorks.has(type)) || nonCatalogDescription.test(description ?? "")) return undefined;
  const character = types.some((type) => characterTypes.has(type)) || !structuredType && characterDescription.test(description ?? "");
  if (!character && !structuredType && (!description || !workDescription.test(description) || nonWorkDescription.test(description))) return undefined;

  const zhName = chineseTerm(entity.labels);
  const zhDescription = chineseTerm(entity.descriptions);
  const chinese = { ...(zhName ? { zhName } : {}), ...(zhDescription ? { zhDescription } : {}) };
  const [name, ...aliases] = entityNames(entity, character ? "P1705" : "P1476");
  if (!name) return undefined;

  if (character) {
    const fandomName = /\bof the same (?:name|title)$/iu.test(description ?? "")
      ? name
      : description?.match(fandomInDescription)?.[1]?.trim().replace(/^the /u, "");
    return { id: entity.id, name, ...chinese, description: description || "Fictional character", aliases: aliases.slice(0, 24), kind: "character", ...(fandomName ? { fandomName } : {}) };
  }

  const year = releaseYear(entity);
  const subtitle = description || structuredType || "";
  const qualifier = structuredType && (year ? `${structuredType}, ${year}` : structuredType);
  return {
    id: entity.id,
    name,
    ...chinese,
    description: year && !/\b[12]\d{3}\b/u.test(subtitle) ? `${subtitle} · ${year}` : subtitle,
    aliases: aliases.slice(0, 24),
    kind: "fandom",
    ...(qualifier ? { qualifier } : {}),
  };
}

type CatalogOptions = {
  fetch?: (url: URL, init: RequestInit) => Promise<Response>;
  userAgent?: string;
};

type CandidateRow = { candidate: FandomCandidate; files: string[] };

export function createWikidataCatalog({ fetch: request = fetch, userAgent = defaultUserAgent }: CatalogOptions = {}): FandomCatalog & {
  chineseLabels(ids: string[]): Promise<Map<string, string>>;
} {
  async function call(params: Record<string, string>, signal: AbortSignal): Promise<ApiReply> {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({ ...params, format: "json" }).toString();
    const response = await request(url, { signal, headers: { "User-Agent": userAgent, Accept: "application/json" } });
    if (!response.ok) throw new Error(`Wikidata responded with HTTP ${response.status}.`);
    const reply = await response.json() as ApiReply | null;
    if (!reply || typeof reply !== "object" || reply.error !== undefined) {
      throw new Error("Wikidata returned an unsuccessful response.");
    }
    return reply;
  }

  async function entities(ids: string[], props: string, signal: AbortSignal): Promise<Record<string, Entity>> {
    const batches: string[][] = [];
    for (let at = 0; at < ids.length; at += wikidataLabelBatchSize) batches.push(ids.slice(at, at + wikidataLabelBatchSize));
    const records = await Promise.all(batches.map(async (batch) => {
      const reply = await call({
        action: "wbgetentities", ids: batch.join("|"), props,
        languages: languages.join("|"), languagefallback: "1",
      }, signal);
      if (!reply.entities) throw new Error("Wikidata did not return item details.");
      return reply.entities;
    }));
    return Object.fromEntries(records.flatMap((record) => Object.entries(record)));
  }

  async function candidates(ids: string[], signal: AbortSignal): Promise<CandidateRow[]> {
    const records = await entities(ids, "labels|aliases|descriptions|claims", signal);
    const byId = new Map<string, CandidateRow>();
    for (const id of ids) {
      // The item is keyed by the requested ID and carries its own canonical ID.
      const entity = records[id];
      const candidate = candidateFor(entity);
      if (candidate) byId.set(candidate.id, { candidate, files: candidate.kind === "fandom" ? pictureTitles(entity) : [] });
      if (byId.size === candidateLimit) break;
    }
    return [...byId.values()];
  }

  async function addPictures(results: CandidateRow[], signal: AbortSignal): Promise<FandomCandidate[]> {
    const files = [...new Set(results.flatMap((result) => result.files))];
    const imageSignal = AbortSignal.any([signal, AbortSignal.timeout(imageTimeoutMs)]);
    const pictures = await commonsPictures(files, request, userAgent, imageSignal);
    return results.map(({ candidate, files }) => {
      const picture = files.map((file) => pictures.get(file)).find(Boolean);
      return picture ? { ...candidate, picture } : candidate;
    });
  }

  async function searchIds(query: string, signal: AbortSignal, limit = 12): Promise<string[]> {
    const replies = await Promise.all(searchLanguages(query).map((language) => call({
      action: "wbsearchentities", search: query, language, uselang: "en", type: "item", limit: String(limit),
    }, signal)));
    const ids = new Set<string>();
    for (const reply of replies) {
      if (!Array.isArray(reply.search)) throw new Error("Wikidata did not return search results.");
      for (const { id } of reply.search) if (id && itemId.test(id)) ids.add(id);
    }
    return [...ids];
  }

  async function qualifiedCharacters(splits: ReturnType<typeof characterFandomSplits>, signal: AbortSignal): Promise<FandomCandidate[]> {
    const searches = await Promise.all(splits.map(async (split) => ({ ...split, ids: await searchIds(split.name, signal, 10) })));
    const ids = [...new Set(searches.flatMap((result) => result.ids))];
    const characters = await entities(ids, "labels|aliases|descriptions|claims", signal);
    const matches = searches.flatMap(({ name, fandom, ids: found }) => found.flatMap((id) => {
      const entity = characters[id];
      const candidate = candidateFor(entity);
      if (candidate?.kind !== "character") return [];
      const key = searchKey(name);
      const labels = [candidate.name, candidate.zhName ?? "", ...candidate.aliases].map(searchKey);
      if (!key || !labels.some((label) => label === key || label.startsWith(`${key} `))) return [];
      const title = fandomKey(fandom);
      if (!title) return [];
      // For example, "Disney's Frozen" in a description can confirm "Frozen".
      const described = candidate.fandomName;
      const withoutOwner = described?.replace(/^.+?['’]s\s+/u, "");
      const named = [described, withoutOwner].find((value) => value && fandomKey(value) === title);
      return [{ candidate, title, named, linked: named ? [] : linkedWorks(entity) }];
    }));
    const linked = [...new Set(matches.flatMap((match) => match.linked))];
    const works = await entities(linked, "labels|aliases", signal);
    const result = new Map<string, FandomCandidate>();
    for (const { candidate, title, named, linked } of matches) {
      const fandomName = named ?? linked.flatMap((id) => {
        const work = works[id];
        if (!work || work.missing !== undefined) return [];
        const names = entityNames(work);
        return names.some((name) => fandomKey(name) === title) ? names.slice(0, 1) : [];
      })[0];
      if (fandomName && !result.has(candidate.id)) result.set(candidate.id, { ...candidate, fandomName });
      if (result.size === candidateLimit) break;
    }
    return [...result.values()];
  }

  return {
    async chineseLabels(ids) {
      if (ids.length > wikidataLabelBatchSize || !ids.every((id) => itemId.test(id))) {
        throw new Error("Expected at most 50 Wikidata item IDs.");
      }
      const labels = new Map<string, string>();
      if (!ids.length) return labels;
      const reply = await call({
        action: "wbgetentities", ids: ids.join("|"), props: "labels", languages: chineseLanguages.join("|"), languagefallback: "1",
      }, AbortSignal.timeout(lookupTimeoutMs));
      if (!reply.entities) throw new Error("Wikidata did not return item details.");
      for (const id of ids) {
        const entity = reply.entities[id];
        if (entity?.id !== id || entity.missing !== undefined) continue;
        const name = chineseTerm(entity.labels);
        if (name) labels.set(id, name);
      }
      return labels;
    },
    async search(text) {
      const query = text.trim();
      if (!query) return [];
      const signal = AbortSignal.timeout(lookupTimeoutMs);
      const results = await candidates(await searchIds(query, signal), signal);
      const splits = characterFandomSplits(query);
      const key = searchKey(query);
      const exact = results.some(({ candidate }) => [candidate.name, candidate.zhName ?? "", ...candidate.aliases].some((name) => searchKey(name) === key));
      if (splits.length && !exact) {
        // A failed auxiliary lookup must not discard ordinary catalog matches.
        const qualified = await qualifiedCharacters(splits, signal).catch((error) => {
          if (!results.length) throw error;
          return [];
        });
        if (qualified.length) return qualified;
      }
      return addPictures(results, signal);
    },
    async get(id) {
      if (!itemId.test(id)) return undefined;
      const signal = AbortSignal.timeout(lookupTimeoutMs);
      const [found] = await addPictures(await candidates([id], signal), signal);
      return found;
    },
    searchPictures: (text, source = "commons") => source === "anilist"
      ? searchAniListPictures(text, { fetch: request, userAgent })
      : searchCommonsPictures(text, { fetch: request, userAgent }),
    getPicture: (title) => isAniListTitle(title)
      ? verifyAniListPicture(title, { fetch: request, userAgent })
      : verifyCommonsPicture(title, { fetch: request, userAgent }),
  };
}
