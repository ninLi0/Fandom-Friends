import { MongoServerError, type Collection, type Db } from "mongodb";
import sharp from "sharp";
import { maxBioPictures, maxPictureBytes, maxPictureDataLength, maxStoredPictureBytes, type BioPicture } from "../../pictures.ts";

interface Illustrations { _id: string; pictures: BioPicture[] }
export class InvalidPicture extends Error {}
export class InvalidPictureCredit extends Error {}
export class TooManyPictures extends Error {}
const invalidPicture = () => new InvalidPicture("Choose a PNG, JPEG, or WebP image up to 2 MB and 16 megapixels.");

/** Decode bounded raster data and re-encode it, dropping metadata and external references. */
async function normalizePicture(data: string): Promise<string> {
  if (typeof data !== "string" || data.length > maxPictureDataLength) throw invalidPicture();
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/u.exec(data);
  if (!match) throw invalidPicture();
  const bytes = Buffer.from(match[2]!, "base64");
  if (!bytes.length || bytes.length > maxPictureBytes || bytes.toString("base64") !== match[2]) throw invalidPicture();
  const options = { limitInputPixels: 16_000_000, failOn: "warning" as const, animated: false };
  try {
    const metadata = await sharp(bytes, options).metadata();
    if (metadata.format !== match[1] || (metadata.pages ?? 1) > 1 || !metadata.width || !metadata.height) throw invalidPicture();
    for (const size of [1280, 960, 640]) {
      const normalized = await sharp(bytes, options).rotate()
        .resize(size, size, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 75, effort: 3 }).timeout({ seconds: 5 }).toBuffer();
      if (normalized.length <= maxStoredPictureBytes) return "data:image/webp;base64," + normalized.toString("base64");
    }
  } catch { throw invalidPicture(); }
  throw invalidPicture();
}

/** Pictures belong to an item and a subject within it; permissions and stars belong to compositions. */
export class Illustrating {
  private readonly illustrations: Collection<Illustrations>;
  constructor(database: Db) { this.illustrations = database.collection("illustrating.items"); }

  async set({ item, tag, data, credit }: { item: string; tag: string; data: string; credit: string }) {
    if (typeof credit !== "string" || credit.trim().length > 100 || /[\u0000-\u001f\u007f]/u.test(credit)) {
      throw new InvalidPictureCredit("Use a picture credit of at most 100 characters on one line.");
    }
    const url = await normalizePicture(data);
    try { await this.illustrations.updateOne({ _id: item }, { $setOnInsert: { pictures: [] } }, { upsert: true }); }
    catch (error) { if (!(error instanceof MongoServerError) || error.code !== 11000) throw error; }
    const result = await this.illustrations.updateOne(
      { _id: item, $or: [{ "pictures.tag": tag }, { [`pictures.${maxBioPictures - 1}`]: { $exists: false } }] },
      [{ $set: { pictures: { $concatArrays: [
        { $filter: { input: "$pictures", as: "picture", cond: { $ne: ["$$picture.tag", { $literal: tag }] } } },
        { $literal: [{ tag, url, credit: credit.trim() }] },
      ] } } }],
    );
    if (result.matchedCount === 0) throw new TooManyPictures("Add pictures to at most five tags in one bio.");
    return { item, tag };
  }

  async remove({ item, tag }: { item: string; tag: string }) {
    await this.illustrations.updateOne({ _id: item }, { $pull: { pictures: { tag } } });
    return { item, tag };
  }

  async clear({ item }: { item: string }) {
    await this.illustrations.deleteOne({ _id: item });
    return { item };
  }

  async clearItems({ items }: { items: string[] }) {
    await this.illustrations.deleteMany({ _id: { $in: items } });
    return { items };
  }

  /**
   * On every item, the picture for `from` becomes its picture for `to`. An item that already has a picture for
   * `to` keeps that one and loses the picture for `from`. Each item changes in one write, so it never ends with
   * two pictures for one tag.
   */
  async retag({ from, to }: { from: string; to: string }) {
    if (from === to) return { from, to };
    const moving = { $eq: ["$$picture.tag", { $literal: from }] };
    await this.illustrations.updateMany({ "pictures.tag": from }, [{ $set: { pictures: { $cond: [
      { $in: [{ $literal: to }, "$pictures.tag"] },
      { $filter: { input: "$pictures", as: "picture", cond: { $not: [moving] } } },
      { $map: { input: "$pictures", as: "picture", in: { $cond: [moving, { $mergeObjects: ["$$picture", { tag: { $literal: to } }] }, "$$picture"] } } },
    ] } } }]);
    return { from, to };
  }

  /** Removes the picture for `tag` from every item. */
  async forgetTag({ tag }: { tag: string }) {
    await this.illustrations.updateMany({ "pictures.tag": tag }, { $pull: { pictures: { tag } } });
    return { tag };
  }

  async _pictures({ item }: { item: string }): Promise<BioPicture[]> {
    return (await this.illustrations.findOne({ _id: item }))?.pictures ?? [];
  }
}
