import type { Collection, Db } from "mongodb";
import { isCatalogArtwork, isCatalogPicture } from "../../catalog/picture.ts";
import type { FandomCandidate, FandomCatalog } from "../../catalog/wikidata.ts";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class FandomNotFound extends Error {}
export class CharacterNotFound extends Error {}
export class PictureNotFound extends Error {}

interface FandomRequest {
  _id: string;
  name: string;
  requestedAt: Date;
}

/** Finds works in an external catalog and keeps requests for works the catalog misses. */
export class FandomCataloging {
  private readonly requests: Collection<FandomRequest>;

  constructor(database: Db, private readonly catalog: FandomCatalog, name = "FandomCataloging") {
    this.requests = database.collection(`${name.toLowerCase()}.requests`);
  }

  async search({ text }: { text: string }) {
    const candidates = await this.catalog.search(text.trim());
    return {
      candidates: candidates.map(({ id, name, description, kind = "fandom", picture, fandomName }) => ({
        id, name, description, kind,
        picture: kind === "fandom" && isCatalogPicture(picture) ? picture : null,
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
    const picture = isCatalogPicture(candidate.picture) ? candidate.picture : null;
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

  async searchPictures({ text }: { text: string }) {
    const pictures = await this.catalog.searchPictures?.(text.trim()) ?? [];
    return { pictures: pictures.filter(isCatalogArtwork).slice(0, 12) };
  }

  async lookUpPicture({ title, target }: { title: string; target: string }) {
    const picture = await this.catalog.getPicture?.(title);
    const artwork = { title, picture };
    if (!isCatalogArtwork(artwork)) throw new PictureNotFound("This Commons image is no longer available for reuse.");
    return { target, artwork };
  }

  async request({ name }: { name: string }) {
    const title = name.trim().replace(/\s+/gu, " ");
    const key = title.normalize("NFKC").toLowerCase();
    try {
      await this.requests.updateOne(
        { _id: key },
        { $setOnInsert: { name: title, requestedAt: new Date() } },
        { upsert: true },
      );
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
    return { requested: true as const };
  }
}

function displayNames(candidate: FandomCandidate) {
  const name = candidate.name.trim().slice(0, 200).toWellFormed();
  const aliases = [...new Set(candidate.aliases.map((alias) => alias.trim()))]
    .filter((alias) => alias && alias !== name && alias.length <= 200)
    .slice(0, 20);
  return { name, aliases };
}
