import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { Illustrating, InvalidPicture, InvalidPictureCredit, TooManyPictures } from "../../src/concepts/Illustrating/Illustrating.ts";
import { maxPictureBytes, maxStoredPictureBytes } from "../../src/pictures.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
async function picture(format: "png" | "jpeg" | "webp" = "png", width = 8, height = 6) {
  const bytes = await sharp({ create: { width, height, channels: 3, background: "#2c59b7" } })
    .withExif({ IFD0: { Artist: "Private camera metadata" } }).toFormat(format).toBuffer();
  return `data:image/${format};base64,${bytes.toString("base64")}`;
}

describe("Illustrating", () => {
  test("pictures normalize, strip metadata, persist, replace, and remain independent", async () => {
    const illustrations = new Illustrating(database());
    expect(await illustrations._pictures({ item: "bio" })).toEqual([]);
    const data = await picture("jpeg", 1600, 800);
    expect(await illustrations.set({ item: "bio", tag: "fern", data, credit: "  Art by Maya  " })).toEqual({ item: "bio", tag: "fern" });
    const saved = (await illustrations._pictures({ item: "bio" }))[0]!;
    expect(saved.credit).toBe("Art by Maya");
    const bytes = Buffer.from(saved.url.split(",")[1]!, "base64");
    expect(bytes.length).toBeLessThanOrEqual(maxStoredPictureBytes);
    const metadata = await sharp(bytes).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(1280);
    expect(metadata.height).toBe(640);
    expect(metadata.exif).toBeUndefined();
    expect((await new Illustrating(database())._pictures({ item: "bio" }))[0]).toEqual(saved);
    await illustrations.set({ item: "other", tag: "fern", data: await picture("webp"), credit: "Other art" });
    await illustrations.set({ item: "bio", tag: "fern", data: await picture(), credit: "Replacement" });
    expect((await illustrations._pictures({ item: "bio" })).map(row => row.credit)).toEqual(["Replacement"]);
    expect((await illustrations._pictures({ item: "other" })).map(row => row.credit)).toEqual(["Other art"]);
  });

  test("invalid files, disguised types, excessive dimensions, and credits leave prior pictures intact", async () => {
    const illustrations = new Illustrating(database());
    const valid = await picture();
    await illustrations.set({ item: "bio", tag: "fern", data: valid, credit: "Original" });
    const before = await illustrations._pictures({ item: "bio" });
    const invalid = [
      "https://example.com/picture.png", "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString("base64"),
      "data:image/png;base64,not-an-image", valid.replace("image/png", "image/jpeg"),
      "data:image/png;base64," + Buffer.alloc(maxPictureBytes + 1).toString("base64"), await picture("png", 5000, 4000),
    ];
    for (const data of invalid) expect(await refusal(() => illustrations.set({ item: "bio", tag: "fern", data, credit: "Changed" }))).toBeInstanceOf(InvalidPicture);
    for (const credit of ["x".repeat(101), "Two\nlines", "Nul\u0000character"]) {
      expect(await refusal(() => illustrations.set({ item: "bio", tag: "fern", data: valid, credit }))).toBeInstanceOf(InvalidPictureCredit);
    }
    expect(await illustrations._pictures({ item: "bio" })).toEqual(before);
  });

  test("concurrent uploads enforce five pictures, allow replacements, and free a removed slot", async () => {
    const illustrations = new Illustrating(database());
    const data = await picture();
    const attempts = await Promise.allSettled(Array.from({ length: 7 }, (_, index) => illustrations.set({ item: "bio", tag: `tag-${index}`, data, credit: "" })));
    expect(attempts.filter(result => result.status === "fulfilled")).toHaveLength(5);
    for (const result of attempts) if (result.status === "rejected") expect(result.reason).toBeInstanceOf(TooManyPictures);
    const rows = await illustrations._pictures({ item: "bio" });
    expect(rows).toHaveLength(5);
    const tag = rows[0]!.tag;
    await illustrations.set({ item: "bio", tag, data, credit: "Updated" });
    expect((await illustrations._pictures({ item: "bio" })).find(row => row.tag === tag)?.credit).toBe("Updated");
    await illustrations.remove({ item: "bio", tag });
    await illustrations.remove({ item: "bio", tag });
    await illustrations.set({ item: "bio", tag: "new", data, credit: "" });
    expect(await illustrations._pictures({ item: "bio" })).toHaveLength(5);
  });

  test("individual and bulk deletion are idempotent and leave other items alone", async () => {
    const illustrations = new Illustrating(database());
    const data = await picture();
    for (const item of ["first", "second", "third"]) await illustrations.set({ item, tag: "tag", data, credit: "" });
    await illustrations.clear({ item: "first" });
    await illustrations.clear({ item: "first" });
    await illustrations.clearItems({ items: ["first", "second", "unknown"] });
    await illustrations.clearItems({ items: [] });
    expect(await illustrations._pictures({ item: "first" })).toEqual([]);
    expect(await illustrations._pictures({ item: "second" })).toEqual([]);
    expect(await illustrations._pictures({ item: "third" })).toHaveLength(1);
  });
});
