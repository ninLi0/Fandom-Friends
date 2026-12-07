import type { Collection, Db, Filter } from "mongodb";
import type { CatalogArtwork } from "../../catalog/picture.ts";
import type { CatalogPicture } from "../../catalog/wikidata.ts";
import { normalizeCharacterName } from "../../pairings.ts";
import { isDuplicateKey } from "../../storage/mongo.ts";
import { withCloseNames } from "./closeNames.ts";

export class InvalidTagName extends Error {}
export class TagNotFound extends Error {}
export class TagAlreadyAdded extends Error {}
export class TagNotAdded extends Error {}
export class ArtworkTagUnavailable extends Error {}
export class TagNameTaken extends Error {}
export class AliasNotFound extends Error {}

export type Tag = string & { readonly __brand: "Tag" };

export function sourcedTagId(source: string): Tag {
  return `source:${source}` as Tag;
}

interface TagDocument {
  _id: Tag;
  name: string;
  zhName?: string;
  zhNameKey?: string;
  aliases?: string[];
  importedName?: string;
  /** What tells a sourced tag apart from others of the same name, such as "2023 anime". */
  qualifier?: string;
  picture?: CatalogPicture;
  characterParent?: Tag;
  characterNames?: string[];
  pending?: true;
}

interface SourcedDefinition {
  source: string;
  name: string;
  zhName?: string | null;
  aliases: string[];
  qualifier: string;
  picture?: CatalogPicture | null;
  character?: { parent: Tag | null };
}

/** One tag on one item. The pair is unique. */
interface AddedDocument<Item> {
  item: Item;
  tag: Tag;
  favorite?: boolean;
  /** Older saved placements used this field; canonical favorite takes precedence. */
  starred?: boolean;
  artwork?: CatalogArtwork;
}

const INVALID_NAME = "A tag name must not be blank and must be at most 64 characters.";
const NOT_FOUND = "There is no such tag.";
const NOT_ADDED = "The item does not have this tag.";
const ARTWORK_TAG_UNAVAILABLE = "Choose an imported fandom or character attached to this bio.";
const artworkTag = /^source:wikidata(?:-character)?:Q[1-9][0-9]*$/u;
const NAME_TAKEN = "Another tag already has this name.";
const active = { pending: { $ne: true } } as const;
/** Compares names ignoring case, as people read them. */
const ignoringCase = { locale: "en", strength: 2 } as const;

function validName(name: string): boolean {
  return name.trim().length > 0 && name.length <= 64;
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Name ignoring case, then name, then tag identity. */
function byName(left: { tag: Tag; name: string }, right: { tag: Tag; name: string }): number {
  return (
    compareText(left.name.toLowerCase(), right.name.toLowerCase()) ||
    compareText(left.name, right.name) ||
    compareText(left.tag, right.tag)
  );
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pairingAliases(name: string, aliases: string[]): string[] {
  const [first, second] = name.split(/\s+/u);
  return second && first && /^\p{L}[\p{L}\p{M}]+$/u.test(first)
    ? [...new Set([...aliases, first])]
    : aliases;
}

function characterNameKeys(name: string, aliases: string[]): string[] {
  return [...new Set([name, ...pairingAliases(name, aliases)].map(normalizeCharacterName))];
}

/** Lets items be found by what they are about. */
export class TaggingConcept<Item extends string = string> {
  private readonly tags: Collection<TagDocument>;
  private readonly added: Collection<AddedDocument<Item>>;
  private indexes: Promise<unknown> | undefined;

  constructor(
    database: Db,
    name = "Tagging",
    private readonly freshID: () => string = () => crypto.randomUUID(),
  ) {
    this.tags = database.collection(`${name.toLowerCase()}.tags`);
    this.added = database.collection(`${name.toLowerCase()}.added`);
  }

  /** Creates the indexes once. If creating them fails, the next action tries again. */
  #ready() {
    this.indexes ??= Promise.all([
      this.added.createIndex({ item: 1, tag: 1 }, { unique: true }),
      this.added.createIndex({ tag: 1 }),
      this.tags.createIndex({ importedName: 1 }, { unique: true, sparse: true }),
      this.tags.createIndex({ name: 1 }),
      this.tags.createIndex({ characterNames: 1 }, { sparse: true }),
      this.tags.createIndex({ zhNameKey: 1 }, { sparse: true }),
    ]).catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    return this.indexes;
  }

  async define({ name }: { name: string }) {
    if (!validName(name)) throw new InvalidTagName(INVALID_NAME);
    const tag = this.freshID() as Tag;
    await this.tags.insertOne({ _id: tag, name });
    return { tag };
  }

  async setChineseLabel({ tag, zhName }: { tag: Tag; zhName: string | null }) {
    const update = zhName ? { $set: { zhName, zhNameKey: normalizeCharacterName(zhName) } }
      : { $unset: { zhName: "" as const, zhNameKey: "" as const } };
    const updated = await this.tags.findOneAndUpdate({ _id: tag }, update, { returnDocument: "after", projection: { name: 1, zhName: 1 } });
    if (!updated) throw new TagNotFound(NOT_FOUND);
    return { tag, name: updated.name, zhName: updated.zhName ?? null };
  }

  async #refreshSourced(saved: TagDocument, zhName?: string | null, picture?: CatalogPicture | null) {
    const fields: Partial<Pick<TagDocument, "zhName" | "zhNameKey" | "picture">> = {};
    if (zhName && saved.zhName !== zhName) {
      fields.zhName = zhName;
      fields.zhNameKey = normalizeCharacterName(zhName);
    }
    if (picture && (saved.picture?.url !== picture.url || saved.picture.credit !== picture.credit ||
      saved.picture.sourceUrl !== picture.sourceUrl || saved.picture.license !== picture.license)) fields.picture = picture;
    const clearLabel = zhName === null && saved.zhName !== undefined;
    if (!Object.keys(fields).length && !clearLabel) return saved;
    const updated = await this.tags.findOneAndUpdate(
      { _id: saved._id },
      { $set: fields, ...(clearLabel ? { $unset: { zhName: "", zhNameKey: "" } } : {}) },
      { returnDocument: "after" },
    );
    if (!updated) throw new TagNotFound(NOT_FOUND);
    return updated;
  }

  /** A catalog record and the other names people search for fit in a single atomic insert. */
  async #storeSourced({ source, name, zhName, aliases, qualifier, picture, character }: SourcedDefinition) {
    const tag = sourcedTagId(source);
    const existing = await this.tags.findOne({ _id: tag });
    if (existing) return this.#refreshSourced(existing, zhName, picture);
    await this.#ready();

    const withSuffix = (label: string) => {
      const suffix = ` (${label})`;
      return name.slice(0, 200 - suffix.length).toWellFormed().trimEnd() + suffix;
    };
    const distinctNames = new Set([name, qualifier ? withSuffix(qualifier) : name, withSuffix(source)]);
    for (const displayName of distinctNames) {
      const taken = await this.tags.findOne({ name: { $regex: `^${escapeRegex(displayName)}$`, $options: "i" } });
      if (taken?._id === tag) return this.#refreshSourced(taken, zhName, picture);
      if (taken) continue;

      const otherNames = displayName === name ? aliases : [...new Set([name, ...aliases])];
      const importedName = displayName.normalize("NFKC").toLowerCase();
      const fields: Omit<TagDocument, "_id"> = { name: displayName, aliases: otherNames, importedName };
      if (zhName) {
        fields.zhName = zhName;
        fields.zhNameKey = normalizeCharacterName(zhName);
      }
      if (qualifier.trim()) fields.qualifier = qualifier.trim();
      if (picture) fields.picture = picture;
      if (character) {
        if (character.parent) fields.characterParent = character.parent;
        fields.characterNames = characterNameKeys(displayName, otherNames);
        fields.pending = true;
      }
      try {
        const saved = await this.tags.findOneAndUpdate(
          { _id: tag },
          { $setOnInsert: fields },
          { upsert: true, returnDocument: "after" },
        );
        if (saved) return this.#refreshSourced(saved, zhName, picture);
      } catch (error) {
        if (!isDuplicateKey(error)) throw error;
        const saved = await this.tags.findOne({ _id: tag });
        if (saved) return this.#refreshSourced(saved, zhName, picture);
      }
    }
    throw new Error("The imported tag could not be saved with a distinct name.");
  }

  async defineSourced(definition: Omit<SourcedDefinition, "character">) {
    const saved = await this.#storeSourced(definition);
    return { tag: saved._id, name: saved.name, zhName: saved.zhName ?? null, picture: saved.picture ?? null };
  }

  /**
   * Reserve the tag and any initial fandom. A retry uses the same identity and initial parent; a different
   * requested parent is returned after it, so an existing character can also be placed under another fandom.
   * `parent` is the requested parent, or the initial one when none was requested.
   */
  async defineCharacter({ parent, ...definition }: Omit<SourcedDefinition, "picture" | "character"> & { parent?: Tag | null }) {
    const saved = await this.#storeSourced({ ...definition, character: { parent: parent ?? null } });
    if (!saved.characterNames) throw new TagNotFound(NOT_FOUND);
    const stored = saved.characterParent ? [saved.characterParent] : [];
    return {
      tag: saved._id,
      parents: parent && !stored.includes(parent) ? [...stored, parent] : stored,
      parent: parent ?? saved.characterParent ?? null,
    };
  }

  async publishCharacter({ tag }: { tag: Tag }) {
    const saved = await this.tags.findOneAndUpdate(
      { _id: tag, characterNames: { $exists: true } }, { $unset: { pending: "" } }, { returnDocument: "after" },
    );
    if (!saved) throw new TagNotFound(NOT_FOUND);
    return { tag, name: saved.name, zhName: saved.zhName ?? null, parent: saved.characterParent ?? null };
  }

  /** Reads actual stored names in one call when loading the starter vocabulary. */
  async _named({ names }: { names: string[] }): Promise<Array<{ tag: Tag; name: string }>> {
    const found = await this.tags.find({ ...active, name: { $in: names } }).sort({ _id: 1 }).toArray();
    return found.map(({ _id, name }) => ({ tag: _id, name }));
  }

  async _withName({ name }: { name: string }): Promise<Array<{ tag: Tag; name: string }>> {
    return this._named({ names: [name] });
  }

  async _taken({ name }: { name: string }): Promise<Array<{ tag: Tag }>> {
    const holder = await this.#holderOf(name);
    return holder ? [{ tag: holder._id }] : [];
  }

  /** Every visible tag, with usage counts when a caller needs them. */
  async _catalog({ withUses }: { withUses?: boolean }) {
    const [tags, counts] = await Promise.all([
      this.tags.find(active, { projection: { name: 1, zhName: 1, aliases: 1, qualifier: 1 } }).sort({ _id: 1 }).toArray(),
      withUses === false ? [] : this.added.aggregate<{ _id: Tag; uses: number }>([{ $group: { _id: "$tag", uses: { $sum: 1 } } }]).toArray(),
    ]);
    const uses = new Map(counts.map(({ _id, uses }) => [_id, uses]));
    return {
      tags: tags.map(({ _id, name, zhName, aliases = [], qualifier }) => ({
        tag: _id,
        name,
        ...(zhName ? { zhName } : {}),
        aliases,
        source: _id.startsWith("source:") ? _id.slice("source:".length) : null,
        qualifier: qualifier ?? null,
        uses: uses.get(_id) ?? 0,
      })),
    };
  }

  async _catalogCharacter({ tag }: { tag: Tag }): Promise<Array<{ tag: Tag }>> {
    const found = await this.tags.findOne(
      { _id: tag, ...active, characterNames: { $exists: true } }, { projection: { _id: 1 } },
    );
    return found ? [{ tag }] : [];
  }

  async _characters({ names, curatedNames }: { names: string[]; curatedNames: string[] }) {
    const rows = await this.tags.find(
      { ...active, $or: [
        { characterNames: { $in: names } },
        { zhNameKey: { $in: names }, characterNames: { $exists: true } },
        { name: { $in: curatedNames }, _id: { $not: /^source:/u } },
      ] },
      { projection: { name: 1, zhName: 1, aliases: 1, characterNames: 1 } },
    ).sort({ _id: 1 }).toArray();
    const matches = rows.map(({ _id, name, zhName, aliases = [], characterNames }) => {
      const searchable = zhName && !aliases.includes(zhName) ? [...aliases, zhName] : aliases;
      return { tag: _id, name, ...(zhName ? { zhName } : {}), aliases: characterNames ? pairingAliases(name, searchable) : searchable };
    });
    return { matches };
  }

  /** Another visible tag whose name is `name`, ignoring case. */
  async #holderOf(name: string, except?: Tag) {
    return this.tags.findOne(
      { ...active, name, ...(except === undefined ? {} : { _id: { $ne: except } }) },
      { collation: ignoringCase, projection: { _id: 1 } },
    );
  }

  async rename({ tag, name }: { tag: Tag; name: string }) {
    const current = await this.tags.findOne({ _id: tag, ...active });
    if (!current) throw new TagNotFound(NOT_FOUND);
    if (!validName(name)) throw new InvalidTagName(INVALID_NAME);
    if (await this.#holderOf(name, tag)) throw new TagNameTaken(NAME_TAKEN);
    const names = current.characterNames
      ? { characterNames: characterNameKeys(name, current.aliases ?? []) }
      : {};
    const renamed = await this.tags.updateOne({ _id: tag, ...active }, { $set: { name, ...names } });
    if (renamed.matchedCount === 0) throw new TagNotFound(NOT_FOUND);
    return { tag };
  }

  async retire({ tag }: { tag: Tag }) {
    // The tag goes first. If the second write fails, the leftover rows name a tag that no longer exists,
    // and every query ignores them.
    const retired = await this.tags.deleteOne({ _id: tag });
    if (retired.deletedCount === 0) throw new TagNotFound(NOT_FOUND);
    await this.added.deleteMany({ tag });
    return { tag };
  }

  async removeAlias({ tag, name }: { tag: Tag; name: string }) {
    const current = await this.tags.findOne({ _id: tag, ...active });
    if (!current) throw new TagNotFound(NOT_FOUND);
    const aliases = current.aliases ?? [];
    if (!aliases.includes(name)) throw new AliasNotFound("The tag has no such alternate name.");
    const rest = aliases.filter((alias) => alias !== name);
    const names = current.characterNames ? { characterNames: characterNameKeys(current.name, rest) } : {};
    await this.tags.updateOne({ _id: tag }, { $set: { aliases: rest, ...names } });
    return { tag };
  }

  /**
   * Moves every item from one tag to another, as when two tags are merged. A star moves with the item. A chosen
   * artwork moves only to a sourced fandom or character, which is the only kind of tag that can carry one, and
   * never replaces an artwork the item already chose for `to`.
   */
  async retag({ from, to }: { from: Tag; to: Tag }) {
    if ((await this.tags.countDocuments({ _id: to, ...active }, { limit: 1 })) === 0) throw new TagNotFound(NOT_FOUND);
    if (from === to) return { from, to };
    await this.#ready();
    const moving = await this.added.find({ tag: from }).toArray();
    if (moving.length === 0) return { from, to };
    const keepsArtwork = artworkTag.test(to);
    const already = new Map(
      (await this.added.find({ tag: to, item: { $in: moving.map(({ item }) => item) } } as never).toArray())
        .map((attachment) => [attachment.item, attachment]),
    );
    for (const { item, favorite, starred, artwork } of moving) {
      const kept = already.get(item);
      if (kept === undefined) {
        try {
          await this.added.updateOne(
            { item, tag: from } as AddedDocument<Item>,
            keepsArtwork ? { $set: { tag: to } } : { $set: { tag: to }, $unset: { artwork: "" } },
          );
          continue;
        } catch (error) {
          // The item was given `to` since the read above. Its own attachment stays, as below.
          if (!isDuplicateKey(error)) throw error;
        }
      }
      const wasStarred = (favorite ?? starred) === true;
      if (wasStarred && (kept?.favorite ?? kept?.starred) !== true) {
        await this.added.updateOne({ item, tag: to } as AddedDocument<Item>, { $set: { favorite: true }, $unset: { starred: "" } });
      }
      if (artwork && keepsArtwork) {
        await this.added.updateOne({ item, tag: to, artwork: { $exists: false } } as Filter<AddedDocument<Item>>, { $set: { artwork } });
      }
      await this.added.deleteOne({ item, tag: from } as AddedDocument<Item>);
    }
    return { from, to };
  }

  async add({ item, tag }: { item: Item; tag: Tag }) {
    if ((await this.tags.countDocuments({ _id: tag, ...active }, { limit: 1 })) === 0) throw new TagNotFound(NOT_FOUND);
    await this.#ready();
    try {
      await this.added.insertOne({ item, tag } as AddedDocument<Item>);
    } catch (error) {
      if (isDuplicateKey(error)) throw new TagAlreadyAdded("The item already has this tag.");
      throw error;
    }
    return { item, tag };
  }

  async remove({ item, tag }: { item: Item; tag: Tag }) {
    const removed = await this.added.deleteOne({ item, tag } as AddedDocument<Item>);
    if (removed.deletedCount === 0) throw new TagNotAdded(NOT_ADDED);
    return { item, tag };
  }

  /** A favorite belongs to this tag placement, never to the shared tag itself. */
  async setFavorite({ item, tag, favorite }: { item: Item; tag: Tag; favorite: boolean }) {
    if ((await this.tags.countDocuments({ _id: tag, ...active }, { limit: 1 })) === 0) throw new TagNotFound(NOT_FOUND);
    const updated = await this.added.updateOne(
      { item, tag } as AddedDocument<Item>,
      favorite ? { $set: { favorite: true }, $unset: { starred: "" } } : { $unset: { favorite: "", starred: "" } },
    );
    if (updated.matchedCount === 0) throw new TagNotAdded(NOT_ADDED);
    return { item, tag };
  }

  /** Clear selected items without retiring vocabulary used by other people. */
  async clearItems({ items }: { items: Item[] }) {
    await this.added.deleteMany({ item: { $in: items } } as Filter<AddedDocument<Item>>);
    return { items };
  }

  async setArtwork({ item, tag, artwork }: { item: Item; tag: Tag; artwork: CatalogArtwork }) {
    if (!artworkTag.test(tag)) throw new ArtworkTagUnavailable(ARTWORK_TAG_UNAVAILABLE);
    const updated = await this.added.updateOne({ item, tag } as AddedDocument<Item>, { $set: { artwork } });
    if (updated.matchedCount === 0) throw new ArtworkTagUnavailable(ARTWORK_TAG_UNAVAILABLE);
    return { item, tag };
  }

  async _suggest({ text, limit }: { text: string; limit?: number | null }): Promise<Array<{ tag: Tag; name: string }>> {
    const escaped = escapeRegex(text);
    const matches = { $regex: escaped, $options: "i" };
    // Browsing the whole list still yields its canonical names and aliases once each.
    const translated = text ? { $cond: [{ $gt: ["$zhName", null] }, ["$zhName"], []] } : [];
    const names = [
      { $match: { ...active, $or: [{ name: matches }, { aliases: matches }, { zhName: matches }] } },
      { $project: { name: { $setUnion: [["$name"], { $ifNull: ["$aliases", []] }, translated] } } },
      { $unwind: "$name" },
      { $match: { name: matches } },
    ];
    if (limit == null) {
      const found = await this.tags.aggregate<TagDocument>(names).toArray();
      return found.map(({ _id, name }) => ({ tag: _id, name })).sort(byName);
    }

    const matchesPattern = (regex: string) => ({ $regexMatch: { input: "$name", regex, options: "i" } });
    const found = await this.tags.aggregate<TagDocument>([
      ...names,
      { $set: { rank: { $cond: [matchesPattern(`\\A${escaped}\\z`), 0, { $cond: [matchesPattern(`\\A${escaped}`), 1, 2] }] } } },
      { $group: { _id: "$_id", best: { $top: { sortBy: { rank: 1, name: 1 }, output: { rank: "$rank", name: "$name" } } } } },
      { $sort: { "best.rank": 1, "best.name": 1, _id: 1 } },
      { $limit: limit },
      { $project: { name: "$best.name" } },
    ], { collation: { locale: "en", strength: 2 } }).toArray();
    return withCloseNames(text, limit, found.map(({ _id, name }) => ({ tag: _id, name })), (answered) =>
      this.tags.find({ ...active, _id: { $nin: answered } }, { projection: { name: 1, zhName: 1, aliases: 1 } }).toArray());
  }

  async _get({ tag }: { tag: Tag }) {
    const found = await this.tags.findOne({ _id: tag, ...active });
    return found === null ? [] : [{ name: found.name, zhName: found.zhName ?? null }];
  }

  async _picture({ tag }: { tag: Tag }): Promise<Array<{ picture: CatalogPicture }>> {
    const found = await this.tags.findOne({ _id: tag, ...active }, { projection: { picture: 1 } });
    return found?.picture ? [{ picture: found.picture }] : [];
  }

  async _artworkTarget({ item, tag }: { item: Item; tag: Tag }): Promise<Array<{ tag: Tag }>> {
    if (!artworkTag.test(tag)) return [];
    const found = await this.added.findOne({ item, tag } as AddedDocument<Item>, { projection: { _id: 1 } });
    return found ? [{ tag }] : [];
  }

  async #attachedTags(item: Item) {
    const attachments = await this.added.find({ item } as AddedDocument<Item>).toArray();
    // Reading the tags again leaves out any tag retired since it was added.
    const tags = attachments.length === 0
      ? []
      : await this.tags.find({ _id: { $in: attachments.map(({ tag }) => tag) }, ...active }).toArray();
    return { attachments, tags };
  }

  async _tagsOf({ item }: { item: Item }): Promise<Array<{ tag: Tag; name: string }>> {
    const { tags } = await this.#attachedTags(item);
    return tags.map(({ _id, name }) => ({ tag: _id, name })).sort(byName);
  }

  async _cardTagsOf({ item }: { item: Item }) {
    const { attachments, tags } = await this.#attachedTags(item);
    const choices = new Map(attachments.map((attachment) => [attachment.tag, attachment]));
    return tags
      .map(({ _id, name, zhName, picture }) => ({
        tag: _id,
        name,
        zhName: zhName ?? null,
        picture: picture ?? null,
        favorite: (choices.get(_id)?.favorite ?? choices.get(_id)?.starred ?? false) === true,
        artwork: choices.get(_id)?.artwork ?? null,
      }))
      .sort(byName);
  }

  async _itemsWith({ tag }: { tag: Tag }): Promise<Array<{ item: Item }>> {
    if ((await this.tags.countDocuments({ _id: tag, ...active }, { limit: 1 })) === 0) return [];
    const rows = await this.added.find({ tag }).toArray();
    return rows.map(({ item }) => ({ item })).sort((left, right) => compareText(left.item, right.item));
  }
}
