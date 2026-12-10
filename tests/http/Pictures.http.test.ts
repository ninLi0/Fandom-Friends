import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { startApp, type Answer } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
async function done(request: Promise<Answer>) {
  const response = await request;
  expect(response.status).toBe(200);
  return response.body;
}
async function image() {
  const bytes = await sharp({ create: { width: 16, height: 12, channels: 3, background: "#d9bd86" } }).png().toBuffer();
  return "data:image/png;base64," + bytes.toString("base64");
}

describe("pictures on bio tags, starred or not", () => {
  test("chosen Commons artwork coexists with personal uploads and boundaries, with independent cleanup", async () => {
    const artwork = {
      title: "File:Fan event.jpg",
      picture: {
        url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Fan_event.jpg",
        sourceUrl: "https://commons.wikimedia.org/wiki/File:Fan_event.jpg",
        credit: "Example artist · CC BY-SA 4.0",
        license: "https://creativecommons.org/licenses/by-sa/4.0/",
      },
    };
    const app = await startApp(database(), { fandomCatalog: {
      async search() { return []; },
      async get(id) { return id === "Q65059474" ? { id, name: "Genshin Impact", description: "Game", aliases: [] } : undefined; },
      async getPicture(title) { return title === artwork.title ? artwork.picture : undefined; },
    } });
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "Two kinds of art" }));
    const tag = (await done(alice("/fandoms/add", { id: "Q65059474" }))).tag.main;
    await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/tags/favorite", { bio, tag, favorite: true }));
    await done(alice("/bios/tags/picture", { bio, tag, title: artwork.title }));
    await done(alice("/bios/pictures/set", { bio, tag, data: await image(), credit: "My own drawing" }));
    await done(alice("/bios/boundaries", { bio, boundaries: ["Spoilers"] }));
    await done(alice("/sharing/claim", { handle: "alice" }));
    await done(alice("/sharing/display", { bio }));

    const before = (await done(app.visitor("/cards/view", { handle: "alice" }))).card;
    expect(before.tags[0]).toMatchObject({ tag, favorite: true, artwork });
    expect(before.pictures).toEqual([expect.objectContaining({ tag, credit: "My own drawing" })]);
    expect(before.boundaries).toEqual(["Spoilers"]);
    expect(before).not.toHaveProperty("contacts");

    // The star only marks a current favorite: clearing it keeps both kinds of picture.
    await done(alice("/bios/tags/favorite", { bio, tag, favorite: false }));
    const unstarred = (await done(app.visitor("/cards/view", { handle: "alice" }))).card;
    expect(unstarred.tags[0]).toMatchObject({ tag, favorite: false, artwork });
    expect(unstarred.pictures).toEqual([expect.objectContaining({ tag, credit: "My own drawing" })]);
    expect(unstarred.boundaries).toEqual(["Spoilers"]);

    await done(alice("/bios/tags/remove", { bio, tag }));
    const reattached = await done(alice("/bios/tags/add", { bio, tag }));
    expect(reattached.card.tags[0]).toMatchObject({ tag, favorite: false, artwork: null });
    expect(reattached.card.pictures).toEqual([]);
    expect(reattached.card.boundaries).toEqual(["Spoilers"]);
  });

  test("clearing a legacy star keeps the saved picture and drops the old field", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "Legacy starred art" }));
    const tag = await app.tag("Frieren");
    await done(alice("/bios/tags/add", { bio, tag }));
    await database().collection("tagging.added").updateOne({ item: bio, tag }, { $set: { starred: true } });
    expect((await done(alice("/bios/view", { bio }))).card.tags[0]).toMatchObject({ tag, favorite: true });
    await done(alice("/bios/pictures/set", { bio, tag, data: await image(), credit: "Old favorite" }));
    await done(alice("/sharing/claim", { handle: "alice" }));
    await done(alice("/sharing/display", { bio }));
    expect((await done(app.visitor("/cards/view", { handle: "alice" }))).card.pictures).toHaveLength(1);

    await done(alice("/bios/tags/favorite", { bio, tag, favorite: false }));
    const card = (await done(app.visitor("/cards/view", { handle: "alice" }))).card;
    expect(card.tags[0].favorite).toBe(false);
    expect(card.pictures).toHaveLength(1);
    expect(await app.runtime.instances.Illustrating._pictures({ item: bio })).toHaveLength(1);
    expect(await database().collection("tagging.added").findOne({ item: bio, tag })).not.toHaveProperty("starred");
  });

  test("the larger request allowance applies only to bounded picture uploads", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "Large picture" }));
    const tag = await app.tag("Sketch swaps");
    await done(alice("/bios/tags/add", { bio, tag }));
    const bytes = await sharp(randomBytes(900 * 600 * 3), { raw: { width: 900, height: 600, channels: 3 } }).png().toBuffer();
    const data = "data:image/png;base64," + bytes.toString("base64");
    expect(data.length).toBeGreaterThan(1_048_576);
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "Large test image" }));
    expect((await done(alice("/bios/view", { bio }))).card.pictures).toHaveLength(1);
    // The adapter rejects over-limit bodies before parsing/endpoint validation, with no detail sentence.
    const ordinary = await alice("/bios/details", { bio, displayName: "Alice", note: data });
    expect(ordinary.status).toBe(400);
    expect(ordinary.body).toEqual({ error: "INVALID_REQUEST" });
    const oversized = await alice("/bios/pictures/set", { bio, tag, data: "x".repeat(3 * 1024 * 1024), credit: "" });
    expect(oversized.status).toBe(400);
    expect(oversized.body).toEqual({ error: "INVALID_REQUEST" });
  });

  test("only the owner may upload, only to a tag on the bio, and all input is bounded", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    const { bio } = await done(alice("/bios/start", { name: "Private draft" }));
    const tag = await app.tag("Frieren");
    const input = { bio, tag, data: await image(), credit: "My art" };
    expect((await app.visitor("/bios/pictures/set", input)).status).toBe(401);
    expect((await bob("/bios/pictures/set", input)).status).toBe(404);
    expect((await alice("/bios/pictures/set", input)).body.code).toBe("TAG_NOT_ADDED");
    await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/pictures/set", input));
    expect((await done(alice("/bios/view", { bio }))).card.tags[0].favorite).toBe(false);
    expect((await alice("/bios/pictures/set", { ...input, owner: "bob" })).status).toBe(400);
    expect((await alice("/bios/pictures/set", { ...input, data: { $ne: "" } })).status).toBe(400);
    expect((await alice("/bios/pictures/set", { ...input, data: "data:image/png;base64,AAAA" })).body.code).toBe("INVALID_PICTURE");
    expect((await bob("/bios/pictures/remove", { bio, tag })).status).toBe(404);
    expect((await done(alice("/bios/view", { bio }))).card.pictures).toHaveLength(1);
  });

  test("saved pictures follow bio publication and edits; no unauthenticated draft lookup exists", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "My sketch" }));
    const tag = await app.tag("Fern");
    await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/tags/favorite", { bio, tag, favorite: true }));
    const data = await image();
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "Art by Alice" }));
    expect((await app.visitor("/bios/view", { bio })).status).toBe(401);
    await done(alice("/sharing/claim", { handle: "alice" }));
    expect((await app.visitor("/cards/view", { handle: "alice" })).status).toBe(404);
    await done(alice("/sharing/display", { bio }));
    const publicCard = (await done(app.visitor("/cards/view", { handle: "alice" }))).card;
    expect(publicCard.pictures).toEqual((await done(alice("/bios/view", { bio }))).card.pictures);
    expect(publicCard.pictures[0]).toMatchObject({ tag, credit: "Art by Alice", url: expect.stringContaining("data:image/webp;base64,") });
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "Revised credit" }));
    expect((await done(app.visitor("/cards/view", { handle: "alice" }))).card.pictures[0].credit).toBe("Revised credit");
    await done(alice("/sharing/hide"));
    expect((await app.visitor("/cards/view", { handle: "alice" })).status).toBe(404);
  });

  test("tag removal and bio deletion clear stored pictures, and unstarring keeps them", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "My art" }));
    const tag = await app.tag("Frieren");
    const data = await image();
    await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/tags/favorite", { bio, tag, favorite: true }));
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "" }));
    await done(alice("/bios/tags/favorite", { bio, tag, favorite: false }));
    expect(await app.runtime.instances.Illustrating._pictures({ item: bio })).toHaveLength(1);
    for (const action of ["remove", "discard"]) {
      await done(alice("/bios/pictures/set", { bio, tag, data, credit: "" }));
      if (action === "remove") await done(alice("/bios/tags/remove", { bio, tag }));
      if (action === "discard") await done(alice("/bios/discard", { bio }));
      expect(await app.runtime.instances.Illustrating._pictures({ item: bio })).toEqual([]);
      if (action === "remove") await done(alice("/bios/tags/add", { bio, tag }));
    }
  });
});
