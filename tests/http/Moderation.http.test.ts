/**
 * Moderation over HTTP: who may use it, and each change a moderator makes to the tag list by hand.
 * Suggestions and the tag review are in Suggestions.http.test.ts.
 */
import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import type { FandomCandidate, FandomCatalog } from "../../src/catalog/wikidata.ts";
import type { Tag } from "../../src/concepts/Tagging/Tagging.ts";
import { tagNames } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";
import { startModeratedApp } from "../support/moderation.ts";

const database = useTestDatabase();

type App = Awaited<ReturnType<typeof startModeratedApp>>;

/** Every moderation request, with a body it accepts. Only the status check is open to every signed-in person. */
async function everyRequest(app: App): Promise<Array<[string, Record<string, unknown>]>> {
  const frieren = await app.tag("Frieren");
  const fern = await app.tag("Fern");
  return [
    ["/moderation/tags/list", { text: "", offset: 0 }],
    ["/moderation/tags/rename", { tag: frieren, name: "Frieren: Beyond Journey's End" }],
    ["/moderation/tags/names/add", { tag: frieren, name: "Frieren the Slayer" }],
    ["/moderation/tags/names/remove", { tag: await app.tag("Sousou no Frieren") }],
    ["/moderation/tags/aliases/remove", { tag: frieren, name: "Sousou" }],
    ["/moderation/tags/parents/add", { tag: fern, parent: await app.tag("Dungeon Meshi") }],
    ["/moderation/tags/parents/remove", { tag: fern, parent: frieren }],
    ["/moderation/tags/move", { tag: fern, parent: await app.tag("Dungeon Meshi") }],
    ["/moderation/tags/merge", { tag: await app.tag("Dungeon Meshi"), into: frieren }],
    ["/moderation/tags/retire", { tag: frieren }],
    ["/moderation/requests/list", {}],
    ["/moderation/requests/handle", { request: "witch hat atelier" }],
    ["/moderation/suggestions/list", {}],
    ["/moderation/suggestions/accept", { suggestion: "no-such-suggestion", kind: "retire", subject: frieren, other: null, value: null }],
    ["/moderation/suggestions/dismiss", { suggestion: "no-such-suggestion" }],
    ["/moderation/review", {}],
  ];
}

/** The tag list's row for one main tag, found by searching its name. */
async function listed(app: App, name: string) {
  const { body } = await app.mika("/moderation/tags/list", { text: name, offset: 0 });
  const row = body.tags.find((tag: { name: string }) => tag.name === name);
  if (row === undefined) throw new Error(`The list has no main tag called ${name}.`);
  return row;
}

describe("who may moderate", () => {
  test("the status check says who is a moderator, and needs a session", async () => {
    const app = await startModeratedApp(database());
    expect(await app.mika("/moderation/status")).toMatchObject({ status: 200, body: { moderator: true } });
    expect(await app.olive("/moderation/status")).toMatchObject({ status: 200, body: { moderator: false } });
    const signedOut = await app.visitor("/moderation/status");
    expect(signedOut.status).toBe(401);
    expect(signedOut.body.code).toBe("NOT_SIGNED_IN");
  });

  test("every other moderation request refuses a signed-in person who is not a moderator, and changes nothing", async () => {
    const app = await startModeratedApp(database());
    for (const [path, body] of await everyRequest(app)) {
      const answer = await app.olive(path, body);
      expect({ path, status: answer.status, body: answer.body }).toEqual({
        path, status: 403, body: { error: "FORBIDDEN", code: "ROLE_REQUIRED", detail: "Only moderators can do this." },
      });
    }
    // The rename, merge, and retirement above were all refused.
    expect((await app.visitor("/tags/suggest", { text: "Frieren", limit: 5 })).body.tags.map(({ name }: { name: string }) => name))
      .toEqual(["Frieren", "Sousou no Frieren"]);
    expect((await app.visitor("/tags/suggest", { text: "Dungeon Meshi" })).body.tags[0]).toMatchObject({ name: "Dungeon Meshi", mainName: "Dungeon Meshi" });
  });

  test("every moderation request refuses someone who is not signed in", async () => {
    const app = await startModeratedApp(database());
    for (const [path, body] of await everyRequest(app)) {
      const answer = await app.visitor(path, body);
      expect({ path, status: answer.status, code: answer.body.code }).toEqual({ path, status: 401, code: "NOT_SIGNED_IN" });
    }
  });

  test("deleting a moderator's account revokes the role and keeps the record of what they decided", async () => {
    const app = await startModeratedApp(database());
    await app.runtime.instances.Approving.propose({ kind: "retire", subject: await app.tag("Sketch swaps") as Tag, other: null, value: null, reason: "Test." });
    const [{ suggestion }] = (await app.mika("/moderation/suggestions/list")).body.suggestions;
    expect((await app.mika("/moderation/suggestions/dismiss", { suggestion })).status).toBe(200);

    expect((await app.mika("/account/delete", { username: "mod-mika", password: "mod-mika-test-password" })).body).toEqual({ deleted: true, signedOut: true });
    expect(await app.runtime.instances.Granting._holders({ role: "moderator" })).toEqual([]);
    expect(await database().collection("approving.proposals").findOne({ _id: suggestion })).toMatchObject({ status: "DISMISSED", decidedBy: "mod-mika" });
  });

  test("a username named before it is registered counts once someone registers it", async () => {
    const app = await startModeratedApp(database());
    await app.runtime.instances.Granting.grant({ user: "mod-noor", role: "moderator" });
    const noor = await app.person("mod-noor");
    expect((await noor("/moderation/status")).body).toEqual({ moderator: true });
    expect((await noor("/moderation/tags/list", { text: "", offset: 0 })).status).toBe(200);
  });
});

describe("the tag list", () => {
  test("lists main tags with their kind, other names, parents, origin, and bios", async () => {
    const app = await startModeratedApp(database());
    const started = await app.olive("/bios/start", { name: "Olive's bio" });
    await app.olive("/bios/tags/add", { bio: started.body.bio, tag: await app.tag("Sousou no Frieren") });

    const { status, body } = await app.mika("/moderation/tags/list", { text: "", offset: 0 });
    expect(status).toBe(200);
    // Other names are not rows of their own.
    expect(body.tags.map(({ name }: { name: string }) => name)).toEqual([
      "Dungeon Meshi", "Episode discussions", "Fern", "Fern/Stark", "Frieren", "Interests", "Sketch swaps", "Stark",
    ]);
    expect(body).toMatchObject({ total: 8, offset: 0, more: false });
    expect(await listed(app, "Frieren")).toEqual({
      tag: await app.tag("Frieren"), name: "Frieren", kind: "fandom",
      otherNames: [{ tag: await app.tag("Sousou no Frieren"), name: "Sousou no Frieren" }],
      parents: [], members: 2, source: null, qualifier: null, bios: 1,
    });
    expect(await listed(app, "Fern")).toMatchObject({ kind: "character", parents: [{ tag: await app.tag("Frieren"), name: "Frieren" }] });
    expect(await listed(app, "Fern/Stark")).toMatchObject({ kind: "pairing", members: 0 });
    expect(await listed(app, "Sketch swaps")).toMatchObject({ kind: "interest", otherNames: [{ name: "Art trades" }] });
    expect(await listed(app, "Interests")).toMatchObject({ kind: "interest", members: 2 });
  });

  test("searches names, other names, and sources, ignoring case, one page at a time", async () => {
    const app = await startModeratedApp(database());
    const byOtherName = await app.mika("/moderation/tags/list", { text: "DELICIOUS", offset: 0 });
    expect(byOtherName.body.tags.map(({ name }: { name: string }) => name)).toEqual(["Dungeon Meshi"]);
    expect((await app.mika("/moderation/tags/list", { text: "nothing like this", offset: 0 })).body)
      .toEqual({ tags: [], total: 0, offset: 0, more: false });

    for (let index = 0; index < 30; index += 1) await app.runtime.instances.Tagging.define({ name: `Show ${String(index).padStart(2, "0")}` });
    const first = await app.mika("/moderation/tags/list", { text: "show", offset: 0 });
    expect(first.body).toMatchObject({ total: 30, offset: 0, more: true });
    expect(first.body.tags).toHaveLength(25);
    const second = await app.mika("/moderation/tags/list", { text: "show", offset: 25 });
    expect(second.body).toMatchObject({ total: 30, offset: 25, more: false });
    expect(second.body.tags.map(({ name }: { name: string }) => name)).toEqual(["Show 25", "Show 26", "Show 27", "Show 28", "Show 29"]);
  });

  test("an imported tag shows its source and qualifier", async () => {
    const work: FandomCandidate = { id: "Q1", name: "Witch Hat Atelier", description: "manga series", aliases: ["Tongari Boushi no Atelier"] };
    const fandomCatalog: FandomCatalog = { async search() { return [work]; }, async get(id) { return id === work.id ? work : undefined; } };
    const app = await startModeratedApp(database(), { fandomCatalog });
    expect((await app.olive("/fandoms/add", { id: work.id })).status).toBe(200);
    expect(await listed(app, "Witch Hat Atelier")).toMatchObject({
      kind: "fandom", source: "wikidata:Q1", qualifier: "manga series",
      otherNames: [{ tag: null, name: "Tongari Boushi no Atelier" }],
    });
    expect((await app.mika("/moderation/tags/list", { text: "wikidata:q1", offset: 0 })).body.total).toBe(1);
  });
});

describe("changing tags by hand", () => {
  test("renaming keeps the tag on every bio and refuses a name another tag has", async () => {
    const app = await startModeratedApp(database());
    const frieren = await app.tag("Frieren");
    const started = await app.olive("/bios/start", { name: "Olive's bio" });
    await app.olive("/bios/tags/add", { bio: started.body.bio, tag: frieren });

    expect(await app.mika("/moderation/tags/rename", { tag: frieren, name: "Frieren: Beyond Journey's End" }))
      .toMatchObject({ status: 200, body: { tag: frieren } });
    const viewed = await app.olive("/bios/view", { bio: started.body.bio });
    expect(tagNames(viewed.body.card)).toEqual(["Frieren: Beyond Journey's End"]);

    const taken = await app.mika("/moderation/tags/rename", { tag: frieren, name: "dungeon meshi" });
    expect(taken.status).toBe(409);
    expect(taken.body).toEqual({ error: "CONFLICT", code: "TAG_NAME_TAKEN", detail: "Another tag already has this name." });
    // Changing only the capitals of its own name is allowed.
    expect((await app.mika("/moderation/tags/rename", { tag: frieren, name: "FRIEREN: Beyond Journey's End" })).status).toBe(200);
    expect((await app.mika("/moderation/tags/rename", { tag: frieren, name: " " })).body.code).toBe("INVALID_TAG_NAME");
    expect((await app.mika("/moderation/tags/rename", { tag: "no-such-tag", name: "Anything" })).body.code).toBe("TAG_NOT_FOUND");
  });

  test("adding another name makes it a name people can search for, and refuses a name in use", async () => {
    const app = await startModeratedApp(database());
    const dungeon = await app.tag("Dungeon Meshi");
    const added = await app.mika("/moderation/tags/names/add", { tag: dungeon, name: "Dunmeshi" });
    expect(added.status).toBe(200);
    expect(added.body).toEqual({ tag: dungeon, added: expect.any(String) });
    expect((await app.visitor("/tags/suggest", { text: "Dunmeshi" })).body.tags)
      .toEqual([{ tag: added.body.added, name: "Dunmeshi", main: dungeon, mainName: "Dungeon Meshi", zhName: null }]);

    const taken = await app.mika("/moderation/tags/names/add", { tag: dungeon, name: "fern" });
    expect(taken).toMatchObject({ status: 409, body: { code: "TAG_NAME_TAKEN" } });
    const notMain = await app.mika("/moderation/tags/names/add", { tag: await app.tag("Delicious in Dungeon"), name: "Meshi" });
    expect(notMain).toMatchObject({ status: 404, body: { code: "TAG_NOT_FOUND" } });
    expect((await app.visitor("/tags/suggest", { text: "Meshi" })).body.tags.map(({ name }: { name: string }) => name))
      .toEqual(["Dungeon Meshi", "Dunmeshi"]);
  });

  test("removing another name retires it, and a main tag is not another name", async () => {
    const app = await startModeratedApp(database());
    const sousou = await app.tag("Sousou no Frieren");
    expect(await app.mika("/moderation/tags/names/remove", { tag: sousou })).toMatchObject({ status: 200, body: { tag: sousou } });
    expect((await app.visitor("/tags/suggest", { text: "Sousou" })).body.tags).toEqual([]);
    expect((await listed(app, "Frieren")).otherNames).toEqual([]);

    const main = await app.mika("/moderation/tags/names/remove", { tag: await app.tag("Frieren") });
    expect(main.status).toBe(409);
    expect(main.body).toEqual({ error: "CONFLICT", code: "SYNONYM_NOT_LINKED", detail: "That tag is not another name of a tag." });
    expect((await app.visitor("/tags/suggest", { text: "Frieren" })).body.tags).toHaveLength(1);
  });

  test("an imported tag's catalog names can be removed one at a time", async () => {
    const work: FandomCandidate = { id: "Q2", name: "Delicious Party", description: "anime series", aliases: ["DPPC", "Party Cure"] };
    const fandomCatalog: FandomCatalog = { async search() { return [work]; }, async get(id) { return id === work.id ? work : undefined; } };
    const app = await startModeratedApp(database(), { fandomCatalog });
    const { body } = await app.olive("/fandoms/add", { id: work.id });
    const tag = body.tag.tag;
    expect(await app.mika("/moderation/tags/aliases/remove", { tag, name: "DPPC" })).toMatchObject({ status: 200, body: { tag } });
    expect((await app.visitor("/tags/suggest", { text: "DPPC" })).body.tags).toEqual([]);
    expect((await listed(app, "Delicious Party")).otherNames).toEqual([{ tag: null, name: "Party Cure" }]);
    const missing = await app.mika("/moderation/tags/aliases/remove", { tag, name: "DPPC" });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: "NOT_FOUND", code: "ALIAS_NOT_FOUND", detail: "The tag has no such alternate name." });
  });

  test("parents are added, removed, and moved, and a loop is refused", async () => {
    const app = await startModeratedApp(database());
    const [fern, frieren, dungeon, stark] = await Promise.all(["Fern", "Frieren", "Dungeon Meshi", "Stark"].map(app.tag));

    expect((await app.mika("/moderation/tags/parents/add", { tag: fern, parent: dungeon })).status).toBe(200);
    expect((await listed(app, "Fern")).parents.map(({ name }: { name: string }) => name)).toEqual(["Dungeon Meshi", "Frieren"]);
    expect((await app.mika("/moderation/tags/parents/add", { tag: fern, parent: dungeon })).body.code).toBe("GROUP_ALREADY_PLACED");

    expect((await app.mika("/moderation/tags/parents/remove", { tag: fern, parent: dungeon })).status).toBe(200);
    expect((await listed(app, "Fern")).parents.map(({ name }: { name: string }) => name)).toEqual(["Frieren"]);
    expect((await app.mika("/moderation/tags/parents/remove", { tag: fern, parent: dungeon })).body.code).toBe("GROUP_NOT_PLACED");

    // Moving makes the new parent the only one.
    expect((await app.mika("/moderation/tags/move", { tag: stark, parent: dungeon })).status).toBe(200);
    expect((await listed(app, "Stark")).parents.map(({ name }: { name: string }) => name)).toEqual(["Dungeon Meshi"]);
    expect((await app.mika("/moderation/tags/move", { tag: stark, parent: dungeon })).body.code).toBe("GROUP_ALREADY_PLACED");

    const loop = await app.mika("/moderation/tags/move", { tag: frieren, parent: fern });
    expect(loop.status).toBe(409);
    expect(loop.body.code).toBe("GROUP_CYCLE");
    const otherName = await app.mika("/moderation/tags/parents/add", { tag: fern, parent: await app.tag("Delicious in Dungeon") });
    expect(otherName).toMatchObject({ status: 404, body: { code: "TAG_NOT_FOUND" } });
    expect((await app.mika("/moderation/tags/move", { tag: "no-such-tag", parent: dungeon })).body.code).toBe("TAG_NOT_FOUND");
  });

  test("merging moves the tag's bios, other names, and members to the tag it joins", async () => {
    const app = await startModeratedApp(database());
    const meshi = await app.tag("Dungeon Meshi");
    const frieren = await app.tag("Frieren");
    const fern = await app.tag("Fern");
    // A duplicate fandom with a character of its own and a bio, as people make them.
    const { tag: duplicate } = await app.runtime.instances.Tagging.define({ name: "Frieren (anime)" });
    const { tag: himmel } = await app.runtime.instances.Tagging.define({ name: "Himmel" });
    await app.runtime.instances.Grouping.place({ item: himmel, parent: duplicate });
    const both = await app.olive("/bios/start", { name: "Both" });
    await app.olive("/bios/tags/add", { bio: both.body.bio, tag: duplicate });
    await app.olive("/bios/tags/add", { bio: both.body.bio, tag: frieren });
    await app.olive("/bios/tags/favorite", { bio: both.body.bio, tag: duplicate, favorite: true });
    const one = await app.olive("/bios/start", { name: "One" });
    await app.olive("/bios/tags/add", { bio: one.body.bio, tag: duplicate });
    await app.olive("/bios/tags/add", { bio: one.body.bio, tag: fern });

    const merged = await app.mika("/moderation/tags/merge", { tag: duplicate, into: frieren });
    expect(merged).toMatchObject({ status: 200, body: { tag: duplicate, into: frieren } });

    // The answer came after the bios and members moved.
    const viewedBoth = await app.olive("/bios/view", { bio: both.body.bio });
    expect(viewedBoth.body.card.tags.map(({ name, favorite }: { name: string; favorite: boolean }) => [name, favorite])).toEqual([["Frieren", true]]);
    expect(tagNames((await app.olive("/bios/view", { bio: one.body.bio })).body.card)).toEqual(["Fern", "Frieren"]);
    expect((await listed(app, "Himmel")).parents).toEqual([{ tag: frieren, name: "Frieren" }]);
    expect(await listed(app, "Frieren")).toMatchObject({
      members: 3, bios: 2,
      otherNames: [{ tag: duplicate, name: "Frieren (anime)" }, { tag: await app.tag("Sousou no Frieren"), name: "Sousou no Frieren" }],
    });
    expect((await app.visitor("/tags/suggest", { text: "Frieren (anime)" })).body.tags)
      .toEqual([{ tag: duplicate, name: "Frieren (anime)", main: frieren, mainName: "Frieren", zhName: null }]);

    // Merging a tag whose own other names exist brings them along.
    expect((await app.mika("/moderation/tags/merge", { tag: meshi, into: frieren })).status).toBe(200);
    expect((await app.visitor("/tags/suggest", { text: "Delicious in Dungeon" })).body.tags[0])
      .toMatchObject({ main: frieren, mainName: "Frieren" });

    expect((await app.mika("/moderation/tags/merge", { tag: fern, into: duplicate })).body.code).toBe("SYNONYM_CANONICAL_LINKED");
    expect((await app.mika("/moderation/tags/merge", { tag: duplicate, into: fern })).body.code).toBe("SYNONYM_ALREADY_LINKED");
    expect((await app.mika("/moderation/tags/merge", { tag: fern, into: fern })).body.code).toBe("SYNONYM_OF_ITSELF");
    expect((await app.mika("/moderation/tags/merge", { tag: "no-such-tag", into: frieren })).body.code).toBe("TAG_NOT_FOUND");
  });

  test("retiring a tag removes it from bios and takes its other names and placements with it", async () => {
    const app = await startModeratedApp(database());
    const [frieren, fern, stark, sousou] = await Promise.all(["Frieren", "Fern", "Stark", "Sousou no Frieren"].map(app.tag));
    const started = await app.olive("/bios/start", { name: "Olive's bio" });
    await app.olive("/bios/tags/add", { bio: started.body.bio, tag: frieren });
    await app.olive("/bios/tags/add", { bio: started.body.bio, tag: fern });
    // Fern and Stark lie under Frieren, so Frieren is not retired until they are moved or retired.
    const refused = await app.mika("/moderation/tags/retire", { tag: frieren });
    expect(refused).toEqual({
      status: 409,
      body: { error: "CONFLICT", code: "TAG_HAS_MEMBERS", detail: "This tag still has tags under it. Move those tags under another tag, or retire them, first." },
    });
    expect(tagNames((await app.olive("/bios/view", { bio: started.body.bio })).body.card)).toEqual(["Fern", "Frieren"]);
    for (const member of [fern, stark]) {
      expect((await app.mika("/moderation/tags/parents/remove", { tag: member, parent: frieren })).status).toBe(200);
    }
    // A hand-made tag lies under Fern, so retiring it shows that a retired tag's own placements go too.
    const { tag: himmel } = await app.runtime.instances.Tagging.define({ name: "Himmel" });
    await app.runtime.instances.Grouping.place({ item: himmel, parent: fern as Tag });

    expect(await app.mika("/moderation/tags/retire", { tag: frieren })).toMatchObject({ status: 200, body: { tag: frieren } });
    expect(tagNames((await app.olive("/bios/view", { bio: started.body.bio })).body.card)).toEqual(["Fern"]);
    expect((await app.visitor("/tags/suggest", { text: "Frieren" })).body.tags).toEqual([]);
    expect(await app.runtime.instances.Tagging._get({ tag: sousou as Tag })).toEqual([]);
    expect(await app.mika("/moderation/tags/retire", { tag: himmel })).toMatchObject({ status: 200 });
    expect(await app.runtime.instances.Grouping._above({ item: himmel })).toEqual([]);
    expect(await listed(app, "Fern")).toMatchObject({ parents: [], kind: "fandom", members: 1 });
    // The retired other name no longer points at anything; the other links stay.
    const { links } = await app.runtime.instances.Synonymizing._links({});
    expect(links.map(({ item }): string => item).sort()).toEqual(
      (await Promise.all(["Delicious in Dungeon", "Art trades", "Fern × Stark"].map(app.tag))).sort(),
    );
    expect((await app.mika("/moderation/tags/retire", { tag: frieren })).body.code).toBe("TAG_NOT_FOUND");
  });

  test("a tag placed under one of a tag's other names counts as under it, so the tag is not retired", async () => {
    const app = await startModeratedApp(database());
    const [dungeon, delicious] = await Promise.all(["Dungeon Meshi", "Delicious in Dungeon"].map(app.tag));
    const { tag: marcille } = await app.runtime.instances.Tagging.define({ name: "Marcille" });
    await app.runtime.instances.Grouping.place({ item: marcille, parent: delicious as Tag });
    expect(await listed(app, "Dungeon Meshi")).toMatchObject({ members: 1 });
    expect((await app.mika("/moderation/tags/retire", { tag: dungeon })).body.code).toBe("TAG_HAS_MEMBERS");

    await app.runtime.instances.Grouping.remove({ item: marcille, parent: delicious as Tag });
    expect((await app.mika("/moderation/tags/retire", { tag: dungeon })).status).toBe(200);
  });

  test("a merge carries each bio's star, chosen artwork, and picture to the tag it joins; a retirement removes them", async () => {
    const fandoms: Record<string, FandomCandidate> = {
      Q11: { id: "Q11", name: "Sousou no Frieren", description: "manga series", aliases: [] },
      Q12: { id: "Q12", name: "Frieren: Beyond Journey's End", description: "anime series", aliases: [] },
    };
    const artwork = (title: string) => ({
      title: `File:${title}.jpg`,
      picture: { url: `https://upload.wikimedia.org/wikipedia/commons/${title}.jpg`, sourceUrl: `https://commons.wikimedia.org/wiki/File:${title}.jpg`, credit: "Example artist" },
    });
    const fandomCatalog: FandomCatalog = {
      async search() { return Object.values(fandoms); },
      async get(id) { return fandoms[id]; },
      async getPicture(title) { return ["File:Manga.jpg", "File:Anime.jpg"].includes(title) ? artwork(title.slice(5, -4)).picture : undefined; },
    };
    const app = await startModeratedApp(database(), { fandomCatalog });
    const image = async (background: string) =>
      "data:image/png;base64," + (await sharp({ create: { width: 4, height: 4, channels: 3, background } }).png().toBuffer()).toString("base64");
    const manga = (await app.olive("/fandoms/add", { id: "Q11" })).body.tag.main as string;
    const anime = (await app.olive("/fandoms/add", { id: "Q12" })).body.tag.main as string;
    /** A bio with the tag starred, its catalog artwork chosen, and a picture uploaded. */
    async function dressed(bio: string, tag: string, title: string, color: string) {
      expect((await app.olive("/bios/tags/add", { bio, tag })).status).toBe(200);
      expect((await app.olive("/bios/tags/favorite", { bio, tag, favorite: true })).status).toBe(200);
      expect((await app.olive("/bios/tags/picture", { bio, tag, title })).status).toBe(200);
      expect((await app.olive("/bios/pictures/set", { bio, tag, data: await image(color), credit: `${color} drawing` })).status).toBe(200);
    }
    // One bio has only the tag being merged; the other has both tags, each dressed differently.
    const only = (await app.olive("/bios/start", { name: "Only manga" })).body.bio as string;
    await dressed(only, manga, "File:Manga.jpg", "red");
    const both = (await app.olive("/bios/start", { name: "Both" })).body.bio as string;
    await dressed(both, manga, "File:Manga.jpg", "green");
    await dressed(both, anime, "File:Anime.jpg", "blue");

    expect((await app.mika("/moderation/tags/merge", { tag: manga, into: anime })).status).toBe(200);
    const card = async (bio: string) => (await app.olive("/bios/view", { bio })).body.card;
    const onlyCard = await card(only);
    expect(onlyCard.tags.map(({ tag, favorite, artwork: chosen }: Record<string, unknown>) => ({ tag, favorite, chosen })))
      .toEqual([{ tag: anime, favorite: true, chosen: artwork("Manga") }]);
    expect(onlyCard.pictures).toEqual([expect.objectContaining({ tag: anime, credit: "red drawing" })]);
    const bothCard = await card(both);
    expect(bothCard.tags.map(({ tag, favorite, artwork: chosen }: Record<string, unknown>) => ({ tag, favorite, chosen })))
      .toEqual([{ tag: anime, favorite: true, chosen: artwork("Anime") }]);
    expect(bothCard.pictures).toEqual([expect.objectContaining({ tag: anime, credit: "blue drawing" })]);
    expect(await app.runtime.instances.Illustrating._pictures({ item: both })).toHaveLength(1);

    expect((await app.mika("/moderation/tags/retire", { tag: anime })).status).toBe(200);
    for (const bio of [only, both]) {
      expect(await card(bio)).toMatchObject({ tags: [], pictures: [] });
      expect(await app.runtime.instances.Illustrating._pictures({ item: bio })).toEqual([]);
    }
  });
});

describe("fandom requests", () => {
  test("pending requests are listed oldest first, handled, and pending again when asked for again", async () => {
    const app = await startModeratedApp(database());
    await app.olive("/fandoms/request", { name: "Witch Hat  Atelier" });
    await Bun.sleep(5);
    await app.olive("/fandoms/request", { name: "Kusuriya no Hitorigoto" });
    await Bun.sleep(5);
    const { status, body } = await app.mika("/moderation/requests/list");
    expect(status).toBe(200);
    expect(body.requests).toEqual([
      { request: "witch hat atelier", name: "Witch Hat Atelier", requestedAt: expect.any(String) },
      { request: "kusuriya no hitorigoto", name: "Kusuriya no Hitorigoto", requestedAt: expect.any(String) },
    ]);

    expect(await app.mika("/moderation/requests/handle", { request: "witch hat atelier" }))
      .toMatchObject({ status: 200, body: { request: "witch hat atelier" } });
    expect((await app.mika("/moderation/requests/list")).body.requests.map(({ name }: { name: string }) => name))
      .toEqual(["Kusuriya no Hitorigoto"]);
    const again = await app.mika("/moderation/requests/handle", { request: "witch hat atelier" });
    expect(again.status).toBe(404);
    expect(again.body).toEqual({ error: "NOT_FOUND", code: "REQUEST_NOT_FOUND", detail: "There is no such pending request." });

    await app.olive("/fandoms/request", { name: "Witch Hat Atelier" });
    expect((await app.mika("/moderation/requests/list")).body.requests.map(({ name }: { name: string }) => name))
      .toEqual(["Kusuriya no Hitorigoto", "Witch Hat Atelier"]);
  });
});
