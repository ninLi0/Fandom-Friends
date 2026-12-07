/**
 * Resolves the titles in scripts/prefill/titles.txt through the app's own Wikidata catalog and writes
 * src/seed/prefilled-fandoms.json, which the server loads at start (src/seed/prefill.ts).
 *
 * Run by hand: `bun scripts/prefill-fandoms.ts`. It asks Wikidata and Commons one request at a time with a pause,
 * with the user agent the catalog sends, and keeps every answer under node_modules/.cache/fandom-prefill, so a
 * rerun asks again only for what changed. Delete that folder to fetch everything fresh.
 *
 * Characters come from Wikidata's own links between a work and its characters: the work's "characters" (P674),
 * and the items whose "present in work" (P1441) is the work. When the chosen item has few, its adaptations
 * ("based on", P144, "derivative work", P4969, and for a franchise its parts, P527) and a franchise or series of the same name (P8345, P179) are
 * read too.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { Db } from "mongodb";
import { createWikidataCatalog, type FandomCandidate } from "../src/catalog/wikidata.ts";
import { FandomCataloging } from "../src/concepts/FandomCataloging/FandomCataloging.ts";
import { prefillVersion, type PrefilledCharacter, type PrefilledFandom } from "../src/seed/prefill.ts";

const root = new URL("../", import.meta.url);
const titlesFile = new URL("scripts/prefill/titles.txt", root);
const outputFile = new URL("src/seed/prefilled-fandoms.json", root);
const cacheDir = new URL("node_modules/.cache/fandom-prefill/", root);
const wikidata = "https://www.wikidata.org/w/api.php";
const pauseMs = 300;
const characterLimit = 20;
const candidateLimit = 150;
const fewCharacters = 8;
// The same props and languages the catalog asks for, so a batch answer can stand in for its single-item lookups.
const catalogProps = "labels|aliases|descriptions|claims";
const catalogLanguages = "en|mul|ja|zh|zh-hans|zh-hant|zh-cn|zh-tw|ko";

// ---- Polite, cached requests ----

let userAgent: string | undefined;
let lastRequestAt = 0;
let networkRequests = 0;
let cachedAnswers = 0;
/** Entities already read in a batch, served to the catalog's one-item lookups without asking again. */
const batched = new Map<string, unknown>();

function json(text: string): Response {
  return new Response(text, { status: 200, headers: { "Content-Type": "application/json" } });
}

async function politeFetch(url: URL, init: RequestInit = {}): Promise<Response> {
  const agent = new Headers(init.headers).get("User-Agent");
  if (agent) userAgent ??= agent;
  const params = url.searchParams;
  const single = params.get("ids");
  if (params.get("action") === "wbgetentities" && params.get("props") === catalogProps && single && !single.includes("|")) {
    const entity = batched.get(single);
    if (entity) return json(JSON.stringify({ entities: { [single]: entity } }));
  }

  const file = new URL(`${createHash("sha256").update(url.href).digest("hex")}.json`, cacheDir);
  const saved = await readFile(file, "utf8").catch(() => undefined);
  if (saved !== undefined) {
    cachedAnswers += 1;
    return json(saved);
  }
  if (!userAgent) throw new Error("The catalog's user agent is not known yet.");
  for (let attempt = 1; ; attempt += 1) {
    const wait = lastRequestAt + pauseMs - Date.now();
    if (wait > 0) await Bun.sleep(wait);
    const response = await fetch(url, {
      headers: { "User-Agent": userAgent, Accept: "application/json" },
      signal: AbortSignal.timeout(30_000),
    });
    lastRequestAt = Date.now();
    networkRequests += 1;
    if (response.ok) {
      const text = await response.text();
      await writeFile(file, text);
      return json(text);
    }
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      const retryAfter = Number(response.headers.get("Retry-After")) || 5 * attempt;
      console.warn(`  HTTP ${response.status}; waiting ${retryAfter} s`);
      await Bun.sleep(retryAfter * 1000);
      continue;
    }
    return response;
  }
}

async function ask(params: Record<string, string>): Promise<any> {
  const url = new URL(wikidata);
  url.search = new URLSearchParams({ ...params, format: "json" }).toString();
  const response = await politeFetch(url);
  if (!response.ok) throw new Error(`Wikidata responded with HTTP ${response.status}.`);
  return response.json();
}

type Entity = { id?: string; claims?: Record<string, { rank?: string; mainsnak?: { datavalue?: { value?: unknown } } }[]>; labels?: Record<string, { value?: string }>; sitelinks?: Record<string, unknown> };

/** The item ids a property points at, in the order Wikidata lists them. */
function itemValues(entity: Entity | undefined, property: string): string[] {
  return (entity?.claims?.[property] ?? []).flatMap(({ rank, mainsnak }) => {
    const value = mainsnak?.datavalue?.value as { id?: string } | undefined;
    return rank !== "deprecated" && value?.id ? [value.id] : [];
  });
}

/** Reads entities in batches of 50 with the catalog's props and keeps them for its one-item lookups. */
async function readEntities(ids: string[], withSitelinks = false): Promise<Map<string, Entity>> {
  const found = new Map<string, Entity>();
  for (let start = 0; start < ids.length; start += 50) {
    const reply = await ask({
      action: "wbgetentities",
      ids: ids.slice(start, start + 50).join("|"),
      props: withSitelinks ? `${catalogProps}|sitelinks` : catalogProps,
      languages: catalogLanguages,
      languagefallback: "1",
    });
    for (const [id, entity] of Object.entries((reply.entities ?? {}) as Record<string, Entity & { missing?: unknown }>)) {
      if (entity.missing !== undefined) continue;
      found.set(id, entity);
      const { sitelinks: _sitelinks, ...withoutSitelinks } = entity;
      batched.set(id, withoutSitelinks);
    }
  }
  return found;
}

/** The items whose "present in work" is this work. */
async function presentIn(work: string): Promise<string[]> {
  const reply = await ask({ action: "query", list: "search", srsearch: `haswbstatement:P1441=${work}`, srnamespace: "0", srlimit: "100", srprop: "" });
  return ((reply.query?.search ?? []) as { title?: string }[]).flatMap(({ title }) => title && /^Q\d+$/u.test(title) ? [title] : []);
}

// ---- Matching a title ----

function normalized(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[×✕]/gu, "x").replace(/&/gu, "and").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function sameTitle(title: string, name: string): boolean {
  const strip = (text: string) => normalized(text).replace(/^the /u, "");
  return strip(name) === strip(title);
}

/** 0 when the main name is the title, 1 when only another name is, otherwise undefined. */
function titleMatch(title: string, candidate: FandomCandidate): number | undefined {
  if (sameTitle(title, candidate.name)) return 0;
  return candidate.aliases.some((alias) => sameTitle(title, alias)) ? 1 : undefined;
}

// ---- The run ----

// A line is a title, optionally followed by `=> Q123` to pin the Wikidata item. `## Games` starts the games section.
// In the `## Not listed under` section, `Title: Name, Name` keeps those characters out of that fandom's list.
const titles: { title: string; pinned?: string; games: boolean }[] = [];
const notUnder = new Map<string, Set<string>>();
let inGames = false;
let inExclusions = false;
for (const raw of (await readFile(titlesFile, "utf8")).split("\n")) {
  const line = raw.trim();
  if (line.startsWith("## ")) {
    inGames = /^## games\b/iu.test(line);
    inExclusions = /^## not listed under\b/iu.test(line);
  }
  if (!line || line.startsWith("#")) continue;
  if (inExclusions) {
    const split = line.lastIndexOf(": ");
    if (split < 0) throw new Error(`"${line}" should read "Title: Name, Name".`);
    notUnder.set(line.slice(0, split), new Set(line.slice(split + 2).split(",").map((name) => name.trim()).filter(Boolean)));
    continue;
  }
  const [title, pinned] = line.split(/\s*=>\s*/u);
  titles.push({ title: title!, ...(pinned ? { pinned } : {}), games: inGames });
}
await mkdir(cacheDir, { recursive: true });
const catalog = createWikidataCatalog({ fetch: politeFetch });
// FandomCataloging keeps fandom requests in a collection; this script never calls those actions.
const cataloging = new FandomCataloging({ collection: () => undefined } as unknown as Db, catalog);

const fandoms: PrefilledFandom[] = [];
const characters: PrefilledCharacter[] = [];
const dropped: { title: string; reason: string }[] = [];
const perFandom: { name: string; count: number; candidates: number; fromP674: number; fromP1441: number; refused: number; elsewhere: number; widened: boolean }[] = [];
const characterOwner = new Map<string, string>();
let worksWithP674 = 0;
let worksWithP1441 = 0;

for (const { title, pinned, games } of titles) {
  process.stdout.write(`${title} … `);
  let results: FandomCandidate[];
  try {
    results = await catalog.search(title);
  } catch (error) {
    dropped.push({ title, reason: `search failed: ${error instanceof Error ? error.message : String(error)}` });
    console.log("search failed");
    continue;
  }
  const works = results.filter(({ kind }) => kind === "fandom");
  // The app's own order, with three exceptions: a result whose main name is the title comes before one only also
  // called that; outside the games section a game of that name is passed over when another work is offered ("One
  // Piece" is the series, not the 2005 Game Boy game); and an item Wikidata gives a work type comes before one
  // the catalog only recognized by its description (an English dub, say).
  const isGame = ({ qualifier = "", description }: FandomCandidate) => /^video game/iu.test(qualifier) || /\bvideo game\b/iu.test(description) && !qualifier;
  const match = works
    .map((candidate, order) => ({ candidate, rank: pinned ? (candidate.id === pinned ? 0 : undefined) : titleMatch(title, candidate), order }))
    .filter((entry): entry is { candidate: FandomCandidate; rank: number; order: number } => entry.rank !== undefined)
    .map((entry) => ({ ...entry, game: !games && isGame(entry.candidate) ? 1 : 0, untyped: entry.candidate.qualifier ? 0 : 1 }))
    .sort((left, right) => left.rank - right.rank || left.game - right.game || left.untyped - right.untyped || left.order - right.order)[0]?.candidate;
  if (!match) {
    const first = works[0];
    dropped.push({ title, reason: first ? `no fandom result is called that; the first was "${first.name}" (${first.description})` : results.length ? "the search found only characters" : "the search found nothing the catalog accepts" });
    console.log("dropped");
    continue;
  }
  const source = `wikidata:${match.id}`;
  const twin = fandoms.find((fandom) => fandom.source === source);
  if (twin) {
    dropped.push({ title, reason: `the same entry as "${twin.title}"` });
    console.log("duplicate");
    continue;
  }
  // Reading the work in the catalog's own shape first lets lookUp answer from it.
  const [work] = [...(await readEntities([match.id])).values()];
  let looked;
  try {
    looked = await cataloging.lookUp({ id: match.id });
  } catch (error) {
    dropped.push({ title, reason: `the catalog refused the entry: ${error instanceof Error ? error.message : String(error)}` });
    console.log("refused");
    continue;
  }
  fandoms.push({ title, source: looked.source, name: looked.name, ...(looked.zhName ? { zhName: looked.zhName } : {}), aliases: looked.aliases, qualifier: looked.qualifier, picture: looked.picture });

  // Characters, from the work's own links first.
  const ordered: string[] = [];
  const fromP674 = new Set<string>();
  const fromP1441 = new Set<string>();
  const collect = async (entity: Entity | undefined, id: string) => {
    const listed = itemValues(entity, "P674");
    const present = await presentIn(id);
    if (listed.length) worksWithP674 += id === match.id ? 1 : 0;
    if (present.length) worksWithP1441 += id === match.id ? 1 : 0;
    for (const character of listed) { fromP674.add(character); if (!ordered.includes(character)) ordered.push(character); }
    for (const character of present) { fromP1441.add(character); if (!ordered.includes(character)) ordered.push(character); }
  };
  await collect(work, match.id);
  let widened = false;
  if (ordered.length < fewCharacters) {
    const sameName = (entity: Entity | undefined) => [entity?.labels?.en?.value, entity?.labels?.mul?.value]
      .some((label) => label && [normalized(title), normalized(looked.name)].includes(normalized(label)));
    const adaptations = [...itemValues(work, "P144"), ...itemValues(work, "P4969"), ...itemValues(work, "P527")].slice(0, 8);
    const broader = [...itemValues(work, "P8345"), ...itemValues(work, "P179")].slice(0, 4);
    const related = await readEntities([...new Set([...adaptations, ...broader])].filter((id) => id !== match.id));
    for (const [id, entity] of related) {
      if (!adaptations.includes(id) && !sameName(entity)) continue;
      widened = true;
      await collect(entity, id);
    }
  }

  const candidates = ordered.slice(0, candidateLimit);
  const entities = await readEntities(candidates, true);
  const accepted: { character: PrefilledCharacter; links: number; position: number }[] = [];
  let refused = 0;
  let elsewhere = 0;
  for (const [position, id] of candidates.entries()) {
    try {
      const character = await cataloging.lookUpCharacter({ id });
      if (notUnder.get(title)?.delete(character.name)) continue;
      // A character in several fandoms gets an entry under each; only the same Wikidata item is joined.
      if (characterOwner.has(character.source)) elsewhere += 1;
      accepted.push({
        character: { fandom: looked.source, source: character.source, name: character.name, ...(character.zhName ? { zhName: character.zhName } : {}), aliases: character.aliases, qualifier: character.qualifier },
        links: Object.keys(entities.get(id)?.sitelinks ?? {}).length,
        position,
      });
    } catch {
      refused += 1;
    }
  }
  // Main characters first: the ones with the most Wikipedia articles, then Wikidata's own order.
  // Its 20 best characters not already listed under an earlier fandom, as before, plus any character from an
  // earlier fandom that ranks among its own 20 best, so shared characters do not push out its own (Riku, Kairi).
  const ranked = accepted.sort((left, right) => right.links - left.links || left.position - right.position);
  const ownBest = new Set(ranked.filter(({ character }) => !characterOwner.has(character.source)).slice(0, characterLimit));
  const sharedBest = new Set(ranked.slice(0, characterLimit).filter(({ character }) => characterOwner.has(character.source)));
  const kept = ranked.filter((entry) => ownBest.has(entry) || sharedBest.has(entry));
  for (const { character } of kept) {
    if (!characterOwner.has(character.source)) characterOwner.set(character.source, looked.source);
    characters.push(character);
  }
  perFandom.push({ name: looked.name, count: kept.length, candidates: candidates.length, fromP674: fromP674.size, fromP1441: fromP1441.size, refused, elsewhere, widened });
  console.log(`${looked.name} (${looked.qualifier}) · ${kept.length} characters`);
}

// One entry per line keeps a rerun's diff small and readable.
const version = prefillVersion({ fandoms, characters });
const lines = (entries: readonly unknown[]) => entries.map((entry) => `    ${JSON.stringify(entry)}`).join(",\n");
await writeFile(outputFile, `{\n  "version": ${JSON.stringify(version)},\n  "fandoms": [\n${lines(fandoms)}\n  ],\n  "characters": [\n${lines(characters)}\n  ]\n}\n`);

console.log(`\nResolved ${fandoms.length} of ${titles.length} titles; ${characters.length} characters; version ${version}.`);
console.log(`Requests: ${networkRequests} to the network, ${cachedAnswers} answered from the cache.`);
console.log(`The chosen work itself lists characters (P674) for ${worksWithP674} fandoms; items say they are present in it (P1441) for ${worksWithP1441}.`);
for (const [title, names] of notUnder) if (names.size) console.log(`\nNot found to leave out of ${title}: ${[...names].join(", ")}`);
console.log(`\nDropped (${dropped.length}):`);
for (const { title, reason } of dropped) console.log(`  ${title}: ${reason}`);
console.log("\nCharacters per fandom (kept · candidates · from P674 · from P1441 · not accepted by the catalog · also under an earlier fandom · widened):");
for (const row of perFandom) {
  console.log(`  ${row.name}: ${row.count} · ${row.candidates} · ${row.fromP674} · ${row.fromP1441} · ${row.refused} · ${row.elsewhere}${row.widened ? " · widened" : ""}`);
}

const fandomNames = new Map(fandoms.map(({ source, name }) => [source, name]));
const fandomsOf = new Map<string, { name: string; fandoms: string[] }>();
for (const { source, name, fandom } of characters) {
  const entry = fandomsOf.get(source) ?? { name, fandoms: [] };
  entry.fandoms.push(fandomNames.get(fandom)!);
  fandomsOf.set(source, entry);
}
const shared = [...fandomsOf.values()].filter(({ fandoms: under }) => under.length > 1);
console.log(`\n${fandomsOf.size} distinct characters; ${shared.length} lie under two or more fandoms:`);
for (const { name, fandoms: under } of shared) console.log(`  ${name}: ${under.join(", ")}`);
