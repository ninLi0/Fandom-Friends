import type { Collection, Db } from "mongodb";
import { isCatalogArtwork, isCommonsPicture, isPictureChoice, type PictureSource } from "../../catalog/picture.ts";
import type { FandomCandidate, FandomCatalog } from "../../catalog/wikidata.ts";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class FandomNotFound extends Error {}
export class CharacterNotFound extends Error {}
export class PictureNotFound extends Error {}
export class RequestNotFound extends Error {}

/** A request's identity is its normalized name, so two requests for one work are one request. */
export type FandomRequestId = string & { readonly __brand: "FandomRequest" };

interface FandomRequest {
  _id: FandomRequestId;
  name: string;
  requestedAt: Date;
  /** Set when someone has dealt with the request. A pending request has none. */
  handledAt?: Date;
}

/** Finds works in an external catalog and keeps requests for works the catalog misses. */
export class FandomCataloging {
  private readonly requests: Collection<FandomRequest>;

  constructor(
    database: Db,
    private readonly catalog: FandomCatalog,
    name = "FandomCataloging",
    private readonly clock: () => Date = () => new Date(),
  ) {
    this.requests = database.collection(`${name.toLowerCase()}.requests`);
  }

  async search({ text }: { text: string }) {
    const candidates = await this.catalog.search(text.trim());
    return {
      candidates: candidates.map(({ id, name, zhName, description, zhDescription, kind = "fandom", picture, fandomName }) => ({
        id, name, ...(zhName ? { zhName } : {}), description, ...(zhDescription ? { zhDescription } : {}), kind,
        picture: kind === "fandom" && isCommonsPicture(picture) ? picture : null,
        fandomName: kind === "character" ? fandomName?.trim().slice(0, 200).toWellFormed() || null : null,
      })),
    };
  }

  async lookUp({ id }: { id: string }) {
    const candidate = await this.catalog.get(id);
    const names = candidate && displayNames(candidate);
    if (!candidate || !names?.name || candidate.kind === "character") {
      throw new FandomNotFound("This fandom could not be found in the catalog.");
    }
    const qualifier = (candidate.qualifier || candidate.description).trim().slice(0, 55).toWellFormed();
    const picture = isCommonsPicture(candidate.picture) ? candidate.picture : null;
    return { source: `wikidata:${candidate.id}`, ...names, qualifier, picture };
  }

  async lookUpCharacter({ id }: { id: string }) {
    const candidate = await this.catalog.get(id);
    const names = candidate && displayNames(candidate);
    if (candidate?.kind !== "character" || !names?.name) {
      throw new CharacterNotFound("This character could not be found in the catalog.");
    }
    return { source: `wikidata-character:${candidate.id}`, ...names, qualifier: "character" };
  }

  /** Searches one picture source: AniList's anime, manga, and characters, or Wikimedia Commons. */
  async searchPictures({ text, source }: { text: string; source: PictureSource }) {
    const pictures = await this.catalog.searchPictures?.(text.trim(), source) ?? [];
    return { pictures: pictures.filter(isPictureChoice).slice(0, 12) };
  }

  /** The title says which source to ask again: `File:` for Commons, `AniList:` for AniList. */
  async lookUpPicture({ title, target }: { title: string; target: string }) {
    const picture = await this.catalog.getPicture?.(title);
    const artwork = { title, picture };
    if (!isCatalogArtwork(artwork)) throw new PictureNotFound("This picture is no longer available from its source.");
    return { target, artwork };
  }

  async request({ name }: { name: string }) {
    const title = name.trim().replace(/\s+/gu, " ");
    const key = title.normalize("NFKC").toLowerCase() as FandomRequestId;
    const now = this.clock();
    try {
      await this.requests.updateOne(
        { _id: key },
        { $setOnInsert: { name: title, requestedAt: now } },
        { upsert: true },
      );
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
    // A request someone already handled is pending again, as if it were new.
    await this.requests.updateOne(
      { _id: key, handledAt: { $exists: true } },
      { $set: { name: title, requestedAt: now }, $unset: { handledAt: "" } },
    );
    return { requested: true as const };
  }

  async handle({ request }: { request: FandomRequestId }) {
    const handled = await this.requests.updateOne(
      { _id: request, handledAt: { $exists: false } },
      { $set: { handledAt: this.clock() } },
    );
    if (handled.matchedCount === 0) throw new RequestNotFound("There is no such pending request.");
    return { request };
  }

  async _pending(_: Record<string, never>) {
    const rows = await this.requests.find({ handledAt: { $exists: false } }).sort({ requestedAt: 1, _id: 1 }).toArray();
    return rows.map(({ _id, name, requestedAt }) => ({ request: _id, name, requestedAt }));
  }
}

function displayNames(candidate: FandomCandidate) {
  const name = candidate.name.trim().slice(0, 200).toWellFormed();
  const aliases = [...new Set(candidate.aliases.map((alias) => alias.trim()))]
    .filter((alias) => alias && alias !== name && alias.length <= 200)
    .slice(0, 20);
  return { name, aliases, zhName: candidate.zhName?.trim().slice(0, 200).toWellFormed() || null };
}
