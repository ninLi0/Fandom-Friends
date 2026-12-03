import { describe, expect, test } from "bun:test";
import { startApp, type Answer, type Caller } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
async function done(request: Promise<Answer>) {
  const result = await request;
  expect(result.status).toBe(200);
  return result.body;
}
async function save(call: Caller, name: string) {
  return (await done(call("/bios/start", { name }))).bio as string;
}

describe("favorite tags and public boundaries", () => {
  test("stars belong to the selected bio and aliases address the same placement", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const first = await save(alice, "First bio");
    const second = await save(alice, "Second bio");
    const tag = await app.tag("Frieren");
    const alias = await app.tag("Sousou no Frieren");
    for (const bio of [first, second]) await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/tags/favorite", { bio: first, tag: alias, favorite: true }));
    await done(alice("/bios/tags/favorite", { bio: first, tag, favorite: true }));
    expect((await done(alice("/bios/view", { bio: first }))).card.tags[0]).toMatchObject({ tag, favorite: true });
    expect((await done(alice("/bios/view", { bio: second }))).card.tags[0].favorite).toBe(false);
    await done(alice("/sharing/claim", { handle: "alice" }));
    await done(alice("/sharing/display", { bio: first }));
    expect((await done(app.visitor("/cards/view", { handle: "alice" }))).card.tags[0].favorite).toBe(true);
    await done(alice("/bios/tags/remove", { bio: first, tag }));
    await done(alice("/bios/tags/add", { bio: first, tag }));
    expect((await done(alice("/bios/view", { bio: first }))).card.tags[0].favorite).toBe(false);
  });

  test("only the owner can edit stars or boundaries; unbound and malformed inputs do not change the bio", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    const bio = await save(alice, "Introduction");
    const tag = await app.tag("Frieren");
    for (const [path, body] of [
      ["/bios/tags/favorite", { bio, tag, favorite: true }],
      ["/bios/boundaries", { bio, boundaries: ["Spoilers"] }],
    ] as const) {
      expect((await app.visitor(path, body)).status).toBe(401);
      expect((await bob(path, body)).body.code).toBe("BIO_NOT_FOUND");
      expect((await alice(path, { ...body, owner: "bob" })).status).toBe(400);
    }
    expect((await alice("/bios/tags/favorite", { bio, tag, favorite: true })).body.code).toBe("TAG_NOT_ADDED");
    await done(alice("/bios/tags/add", { bio, tag }));
    for (const favorite of ["true", 1, null]) expect((await alice("/bios/tags/favorite", { bio, tag, favorite })).status).toBe(400);
    const before = await done(alice("/bios/view", { bio }));
    for (const boundaries of [[""], ["x".repeat(65)], Array(11).fill("One")]) {
      const result = await alice("/bios/boundaries", { bio, boundaries });
      expect(result.status).toBe(400);
      expect(result.body.code).toBe("INVALID_BOUNDARIES");
    }
    expect((await alice("/bios/boundaries", { bio, boundaries: [{ $ne: "" }] })).status).toBe(400);
    expect(await done(alice("/bios/view", { bio }))).toEqual(before);
  });

  test("boundaries are a separate public list and do not filter discovery or matching", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    const tag = await app.tag("Frieren");
    const bios: string[] = [];
    for (const [call, handle] of [[alice, "alice"], [bob, "bob"]] as const) {
      const bio = await save(call, "Introduction");
      bios.push(bio);
      await done(call("/bios/tags/add", { bio, tag }));
      await done(call("/sharing/claim", { handle }));
      await done(call("/sharing/display", { bio }));
      await done(call("/sharing/open"));
    }
    const before = await done(bob("/match/screen"));
    await done(alice("/bios/boundaries", { bio: bios[0], boundaries: [" Spoilers ", "spoilers", "Ship arguments"] }));
    const card = (await done(app.visitor("/cards/view", { handle: "alice" }))).card;
    expect(card.boundaries).toEqual(["Spoilers", "Ship arguments"]);
    expect(card.tags.map((entry: { tag: string }) => entry.tag)).toEqual([tag]);
    expect((await done(bob("/search", { tags: [tag] }))).people.map((person: { handle: string }) => person.handle)).toEqual(["alice"]);
    const after = await done(bob("/match/screen"));
    expect(after.candidates[0].exactTags).toEqual(before.candidates[0].exactTags);
    expect(after.candidates[0].card.boundaries).toEqual(card.boundaries);
    await done(alice("/bios/boundaries", { bio: bios[0], boundaries: [] }));
    expect((await done(app.visitor("/cards/view", { handle: "alice" }))).card.boundaries).toEqual([]);
  });

  test("discarding a bio removes its stars and boundaries while preserving another bio", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const first = await save(alice, "First");
    const second = await save(alice, "Second");
    const tag = await app.tag("Fern");
    for (const bio of [first, second]) {
      await done(alice("/bios/tags/add", { bio, tag }));
      await done(alice("/bios/tags/favorite", { bio, tag, favorite: true }));
      await done(alice("/bios/boundaries", { bio, boundaries: ["Spoilers"] }));
    }
    await done(alice("/bios/discard", { bio: first }));
    expect(await database().collection("tagging.added").countDocuments({ item: first })).toBe(0);
    expect(await database().collection<{ _id: string }>("describing.descriptions").countDocuments({ _id: first })).toBe(0);
    const retained = await done(alice("/bios/view", { bio: second }));
    expect(retained.card.tags[0].favorite).toBe(true);
    expect(retained.card.boundaries).toEqual(["Spoilers"]);
  });
});
