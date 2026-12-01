import type { Collection, Db } from "mongodb";
import type { FandomCatalog } from "../../catalog/wikidata.ts";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class FandomNotFound extends Error {}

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
    return { candidates: candidates.map(({ id, name, description }) => ({ id, name, description })) };
  }

  async lookUp({ id }: { id: string }) {
    const candidate = await this.catalog.get(id);
    if (!candidate) throw new FandomNotFound("This fandom could not be found in the catalog.");
    const name = candidate.name.trim().slice(0, 200).toWellFormed();
    if (!name) throw new FandomNotFound("This fandom could not be found in the catalog.");
    const aliases = [...new Set(candidate.aliases.map((alias) => alias.trim()))]
      .filter((alias) => alias && alias !== name && alias.length <= 200)
      .slice(0, 20);
    const qualifier = (candidate.qualifier || candidate.description).trim().slice(0, 55).toWellFormed();
    return { source: `wikidata:${candidate.id}`, name, aliases, qualifier };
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
