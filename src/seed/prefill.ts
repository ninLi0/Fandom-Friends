/**
 * Prefills popular fandoms and their main characters, from src/seed/prefilled-fandoms.json, which
 * scripts/prefill-fandoms.ts writes from Wikidata. Each one is added through the same actions `/fandoms/add` and
 * `/characters/add` use, with the same source ids, so a prefilled tag is the tag a later import of that entry reuses.
 *
 * Safe on every start: it adds only what is missing, it is applied once per version of the data file, and an
 * entry a concept refuses is logged and skipped. The server runs it in the background after it is ready.
 */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import type { Db } from "mongodb";
import type { Instances } from "../assembly.ts";
import type { CatalogPicture } from "../catalog/wikidata.ts";
import { sourcedTagId, type Tag } from "../concepts/Tagging/Tagging.ts";
import { withLock } from "../storage/mongo.ts";

export interface PrefilledFandom {
  /** The line of scripts/prefill/titles.txt it was found by. */
  readonly title: string;
  /** `wikidata:Q…`, as FandomCataloging.lookUp gives it. */
  readonly source: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly qualifier: string;
  readonly picture: CatalogPicture | null;
}

/** One character under one fandom. A character in several fandoms has one entry for each, with the same names. */
export interface PrefilledCharacter {
  /** The source of the fandom it lies under, which is in the same file. */
  readonly fandom: string;
  /** `wikidata-character:Q…`, as FandomCataloging.lookUpCharacter gives it. */
  readonly source: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly qualifier: string;
}

export interface PrefillData {
  /** A hash of the fandoms and characters. A start loads the file only when this differs from the last one loaded. */
  readonly version: string;
  readonly fandoms: readonly PrefilledFandom[];
  readonly characters: readonly PrefilledCharacter[];
}

export type PrefillConcepts = Pick<Instances, "Tagging" | "Grouping">;

export interface PrefillReport {
  readonly alreadyLoaded: boolean;
  readonly fandomsAdded: number;
  readonly charactersAdded: number;
  /** Existing characters placed under one more fandom. */
  readonly placementsAdded: number;
  readonly skipped: number;
}

export const prefillFile = new URL("./prefilled-fandoms.json", import.meta.url);
const markerId = "prefilled-fandoms";

export function prefillVersion({ fandoms, characters }: Pick<PrefillData, "fandoms" | "characters">): string {
  return createHash("sha256").update(JSON.stringify({ fandoms, characters })).digest("hex").slice(0, 16);
}

export async function readPrefill(file: URL = prefillFile): Promise<PrefillData> {
  return JSON.parse(await readFile(file, "utf8")) as PrefillData;
}

type Log = Pick<Console, "log" | "warn">;

/** A database failure is worth another try at the next start; anything else is a concept refusing the entry. */
function isRefusal(error: unknown): boolean {
  return !(error instanceof Error && error.name.startsWith("Mongo"));
}

export async function applyPrefill(
  db: Db,
  { Tagging, Grouping }: PrefillConcepts,
  data: PrefillData,
  log: Log = console,
): Promise<PrefillReport> {
  const markers = db.collection<{ _id: string; version: string; appliedAt: Date }>("host.seed");
  if ((await markers.findOne({ _id: markerId }))?.version === data.version) {
    return { alreadyLoaded: true, fandomsAdded: 0, charactersAdded: 0, placementsAdded: 0, skipped: 0 };
  }
  let fandomsAdded = 0;
  let charactersAdded = 0;
  let placementsAdded = 0;
  let skipped = 0;
  let retryLater = false;
  const skip = (what: string, error: unknown) => {
    skipped += 1;
    if (!isRefusal(error)) retryLater = true;
    log.warn(`Prefill: skipped ${what}: ${error instanceof Error ? error.message : String(error)}`);
  };

  const fandomTags = new Map<string, Tag>();
  for (const { source, name, aliases, qualifier, picture } of data.fandoms) {
    try {
      const existing = sourcedTagId(source);
      if ((await Tagging._get({ tag: existing })).length > 0) {
        fandomTags.set(source, existing);
        continue;
      }
      const { tag } = await Tagging.defineSourced({ source, name, aliases: [...aliases], qualifier, picture });
      fandomTags.set(source, tag);
      fandomsAdded += 1;
    } catch (error) {
      skip(`the fandom ${name} (${source})`, error);
    }
  }

  // What already lies directly under each fandom, read once per fandom rather than once per character.
  const placed = new Map<Tag, Set<string>>();
  const fandomNames = new Map(data.fandoms.map(({ source, name }) => [source, name]));
  for (const { fandom, source, name, aliases, qualifier } of data.characters) {
    const parent = fandomTags.get(fandom);
    if (parent === undefined) {
      skip(`the character ${name} (${source})`, new Error(`its fandom ${fandom} was not added`));
      continue;
    }
    try {
      if (!placed.has(parent)) {
        placed.set(parent, new Set((await Grouping._under({ item: parent })).filter(({ direct }) => direct).map(({ member }) => member)));
      }
      const existing = (await Tagging._catalogCharacter({ tag: sourcedTagId(source) })).length > 0;
      if (existing && placed.get(parent)!.has(sourcedTagId(source))) continue;
      // The same three actions as /characters/add: an existing character comes back with this fandom among its parents.
      // A name already taken gets its fandom as the suffix, "Rem (Death Note)", rather than "Rem (character)";
      // a character named like its own fandom keeps "character", so it is not "Inuyasha (Inuyasha)".
      const fandomName = fandomNames.get(fandom) ?? "";
      const suffix = fandomName && fandomName.toLowerCase() !== name.toLowerCase() ? fandomName : qualifier;
      const { tag, parents } = await Tagging.defineCharacter({ source, name, aliases: [...aliases], qualifier: suffix, parent });
      await Grouping.ensureParents({ item: tag, parents });
      await Tagging.publishCharacter({ tag });
      placed.get(parent)!.add(tag);
      if (existing) placementsAdded += 1;
      else charactersAdded += 1;
    } catch (error) {
      skip(`the character ${name} (${source})`, error);
    }
  }

  if (!retryLater) {
    await markers.updateOne({ _id: markerId }, { $set: { version: data.version, appliedAt: new Date() } }, { upsert: true });
  }
  return { alreadyLoaded: false, fandomsAdded, charactersAdded, placementsAdded, skipped };
}

/** Called once the server is ready. It never throws: a failure is logged, and the next start tries again. */
export async function prefillInBackground(db: Db, concepts: PrefillConcepts, log: Log = console): Promise<void> {
  const started = performance.now();
  try {
    // The lock keeps two servers starting together from loading at once. A long first load must not count as stale.
    const report = await withLock(db, "prefill", async () => applyPrefill(db, concepts, await readPrefill(), log), {
      staleAfterMs: 15 * 60_000,
    });
    const took = Math.round(performance.now() - started);
    log.log(report.alreadyLoaded
      ? `Prefill: already loaded (${took} ms).`
      : `Prefill: added ${report.fandomsAdded} fandoms, ${report.charactersAdded} characters and ${report.placementsAdded} more fandoms of existing characters, skipped ${report.skipped} (${took} ms).`);
  } catch (error) {
    log.warn(`Prefill: stopped, and will try again at the next start: ${error instanceof Error ? error.message : String(error)}`);
  }
}
