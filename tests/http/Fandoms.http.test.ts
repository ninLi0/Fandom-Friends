import { expect, test } from "bun:test";
import type { CatalogPicture, FandomCandidate, FandomCatalog } from "../../src/catalog/wikidata.ts";
import { startApp, tagNames } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const fandom: FandomCandidate = {
  id: "Q65059474",
  name: "Genshin Impact",
  description: "2020 video game",
  aliases: ["原神", "Genshin"],
};
const fandomCatalog: FandomCatalog = {
  async search(text) {
    return text === "原神" ? [fandom] : [];
  },
  async get(id) {
    return id === fandom.id ? fandom : undefined;
  },
};

const commonsArtwork = {
  title: "File:Fan event.jpg",
  picture: {
    url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Fan_event.jpg/250px-Fan_event.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Fan_event.jpg",
    credit: "Example artist · CC BY-SA 4.0",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
};

test("search is read-only and a confirmed fandom can be shared and found by an alias", async () => {
  const app = await startApp(database(), { fandomCatalog });
  const alice = await app.person("alice");
  const bob = await app.person("bob");

  const { status, body } = await alice("/fandoms/search", { text: " 原神 " });
  expect(status).toBe(200);
  expect(body).toEqual({ candidates: [{
    id: fandom.id, name: fandom.name, description: fandom.description, kind: "fandom", picture: null, fandomName: null,
  }] });
  expect((await bob("/tags/suggest", { text: "原神", limit: 10 })).body.tags).toEqual([]);

  const imports = await Promise.all([
    alice("/fandoms/add", { id: fandom.id }),
    bob("/fandoms/add", { id: fandom.id }),
  ]);
  expect(imports.map((answer) => answer.status)).toEqual([200, 200]);
  expect(imports[0].body).toEqual(imports[1].body);
  const { tag } = imports[0].body;
  expect(tag).toEqual({ tag: expect.any(String), main: tag.tag, name: fandom.name, mainName: fandom.name });

  const alias = await bob("/tags/suggest", { text: "原神", limit: 10 });
  expect(alias.body.tags).toEqual([{ tag: tag.tag, main: tag.tag, name: "原神", mainName: fandom.name }]);
  const started = await alice("/bios/start", { name: "My bio" });
  const bio = started.body.bio;
  const saved = await alice("/bios/tags/add", { bio, tag: tag.tag });
  expect(saved.status).toBe(200);
  expect(tagNames(saved.body.card)).toEqual([fandom.name]);
  expect((await alice("/sharing/claim", { handle: "genshin-fan" })).status).toBe(200);
  expect((await alice("/sharing/display", { bio })).status).toBe(200);
  expect((await alice("/sharing/open")).status).toBe(200);
  const found = await bob("/search", { tags: [alias.body.tags[0].main] });
  expect(found.status).toBe(200);
  expect(found.body.people.map(({ handle }: { handle: string }) => handle)).toEqual(["genshin-fan"]);
});

test("existing character associations survive direct import, even when names match", async () => {
  const franchise: FandomCandidate = { id: "Q8337", name: "Harry Potter", description: "media franchise", aliases: [] };
  const harry: FandomCandidate = {
    id: "Q3244512", name: "Harry Potter", kind: "character", description: "fictional character",
    fandomName: "Harry Potter", aliases: ["Harry", "Harry James Potter"],
  };
  const app = await startApp(database(), {
    fandomCatalog: {
      async search() { return [franchise, harry]; },
      async get(id) { return [franchise, harry].find((item) => item.id === id); },
    },
  });
  const alice = await app.person("alice");
  const bob = await app.person("bob");
  const results = await alice("/fandoms/search", { text: "Harry Potter" });
  expect(results.status).toBe(200);
  expect(results.body.candidates.map(({ kind, fandomName }: { kind: string; fandomName: string | null }) => [kind, fandomName]))
    .toEqual([["fandom", null], ["character", "Harry Potter"]]);
  expect((await alice("/fandoms/add", { id: harry.id })).body.code).toBe("FANDOM_NOT_FOUND");

  const addedFandom = await alice("/fandoms/add", { id: franchise.id });
  expect(addedFandom.status).toBe(200);
  const fandomTag = addedFandom.body.tag.main;
  expect((await app.visitor("/characters/add", { id: harry.id, fandomTag })).status).toBe(401);
  expect((await alice("/characters/add", { id: franchise.id, fandomTag })).body.code).toBe("CHARACTER_NOT_FOUND");
  for (const name of ["Fern", "Interests"]) {
    const refused = await alice("/characters/add", { id: harry.id, fandomTag: await app.tag(name) });
    expect(refused.status).toBe(404);
    expect(refused.body.code).toBe("CHARACTER_FANDOM_NOT_FOUND");
  }
  const reserved = await app.runtime.instances.Tagging.defineCharacter({
    source: `wikidata-character:${harry.id}`, name: harry.name, aliases: harry.aliases,
    qualifier: "character", parent: fandomTag,
  });
  expect((await app.visitor("/tags/details", { tag: reserved.tag })).status).toBe(404);
  expect((await bob("/tags/suggest", { text: "Harry James Potter", limit: 10 })).body.tags).toEqual([]);
  const added = await alice("/characters/add", { id: harry.id, fandomTag });
  expect(added.status).toBe(200);
  expect(added.body.tag.mainName).toBe("Harry Potter (character)");
  expect(added.body.tag.main).not.toBe(fandomTag);
  expect(added.body.tag.main).toBe(reserved.tag);
  expect((await bob("/characters/add", { id: harry.id })).body).toEqual(added.body);
  expect((await bob("/characters/add", { id: harry.id, fandomTag: await app.tag("Frieren") })).body).toEqual(added.body);
  expect((await app.visitor("/tags/details", { tag: added.body.tag.main })).body)
    .toEqual({ picture: null, parents: [{ tag: fandomTag, name: "Harry Potter" }] });
  expect((await bob("/tags/suggest", { text: "Harry James Potter", limit: 10 })).body.tags[0].main).toBe(added.body.tag.main);
});

test("a character can be added directly and reused without assigning a fandom", async () => {
  const gandalf: FandomCandidate = {
    id: "Q8910", name: "Gandalf", kind: "character", description: "fictional wizard",
    fandomName: "Tolkien's legendarium", aliases: ["Mithrandir"],
  };
  const app = await startApp(database(), {
    fandomCatalog: {
      async search() { return [gandalf]; },
      async get(id) { return id === gandalf.id ? gandalf : undefined; },
    },
  });
  expect((await app.visitor("/characters/add", { id: gandalf.id })).status).toBe(401);
  const alice = await app.person("alice");
  const bob = await app.person("bob");
  const [first, second] = await Promise.all([
    alice("/characters/add", { id: gandalf.id }),
    bob("/characters/add", { id: gandalf.id }),
  ]);
  expect(first.status).toBe(200);
  expect(second.status).toBe(200);
  expect(first.body.fandomTag).toBeNull();
  expect(second.body).toEqual(first.body);
  const tag = first.body.tag.main;
  expect((await bob("/tags/details", { tag })).body).toEqual({ picture: null, parents: [] });
  expect((await bob("/tags/suggest", { text: "Mithrandir", limit: 10 })).body.tags[0].main).toBe(tag);
  expect((await bob("/characters/add", { id: "Q123", fandomTag: tag })).body.code).toBe("CHARACTER_FANDOM_NOT_FOUND");
  const { bio } = (await alice("/bios/start", { name: "My bio" })).body;
  expect((await alice("/bios/tags/add", { bio, tag })).body.card.tags[0].under).toEqual([]);
});

test("an attributed picture from a reselected fandom appears on its existing cards", async () => {
  const picture: CatalogPicture = {
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Fandom.jpg/250px-Fandom.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Fandom.jpg",
    credit: "Example artist · CC BY-SA 4.0",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  };
  let candidate = fandom;
  const app = await startApp(database(), {
    fandomCatalog: {
      async search() { return [candidate]; },
      async get(id) { return id === candidate.id ? candidate : undefined; },
    },
  });
  const alice = await app.person("alice");
  const older = await alice("/fandoms/add", { id: fandom.id });
  expect(older.body.picture).toBeNull();
  const tag = older.body.tag.main;
  const { bio } = (await alice("/bios/start", { name: "My bio" })).body;
  expect((await alice("/bios/tags/add", { bio, tag })).body.card.tags[0].picture).toBeNull();

  candidate = { ...fandom, picture };
  expect((await alice("/fandoms/search", { text: fandom.name })).body.candidates[0].picture).toEqual(picture);
  const refreshed = await alice("/fandoms/add", { id: fandom.id });
  expect(refreshed.status).toBe(200);
  expect(refreshed.body).toEqual({ tag: older.body.tag, picture });
  expect((await app.visitor("/tags/details", { tag })).body.picture).toEqual(picture);
  expect((await alice("/bios/view", { bio })).body.card.tags[0].picture).toEqual(picture);
  expect((await alice("/sharing/claim", { handle: "catalog-fan" })).status).toBe(200);
  expect((await alice("/sharing/display", { bio })).status).toBe(200);
  expect((await app.visitor("/cards/view", { handle: "catalog-fan" })).body.card.tags[0].picture).toEqual(picture);

  candidate = { ...fandom, picture: { ...picture, url: "https://example.com/unverified.jpg" } };
  expect((await alice("/fandoms/search", { text: fandom.name })).body.candidates[0].picture).toBeNull();
  expect((await alice("/fandoms/add", { id: fandom.id })).body.picture).toEqual(picture);
});

test("Commons picture search requires sign-in and returns the reusable choices", async () => {
  const searches: string[] = [];
  const app = await startApp(database(), {
    fandomCatalog: {
      ...fandomCatalog,
      async searchPictures(text) {
        searches.push(text);
        return [commonsArtwork, {
          ...commonsArtwork,
          picture: { ...commonsArtwork.picture, url: "https://example.com/unverified.jpg" },
        }];
      },
    },
  });
  const path = "/fandoms/pictures/search";
  expect((await app.visitor(path, { text: "Genshin Impact" })).status).toBe(401);
  const alice = await app.person("alice");
  expect((await alice(path, { text: " " })).status).toBe(400);
  const results = await alice(path, { text: " Genshin Impact " });
  expect(results.status).toBe(200);
  expect(results.body).toEqual({ pictures: [commonsArtwork] });
  expect(searches).toEqual(["Genshin Impact"]);
});

test("verified Commons pictures stay on one bio's imported tag attachments", async () => {
  const character: FandomCandidate = {
    id: "Q8910", name: "Gandalf", kind: "character", description: "fictional wizard", aliases: [],
  };
  const lookups: string[] = [];
  const app = await startApp(database(), {
    fandomCatalog: {
      ...fandomCatalog,
      async get(id) { return [fandom, character].find((entry) => entry.id === id); },
      async getPicture(title) {
        lookups.push(title);
        return title === commonsArtwork.title ? commonsArtwork.picture : undefined;
      },
    },
  });
  const alice = await app.person("alice");
  const bob = await app.person("bob");
  const { bio } = (await alice("/bios/start", { name: "My bio" })).body;
  const other = (await bob("/bios/start", { name: "Another bio" })).body.bio;
  const work = (await alice("/fandoms/add", { id: fandom.id })).body.tag.main;
  const person = (await alice("/characters/add", { id: character.id })).body.tag.main;
  const starter = await app.tag("Frieren");
  const path = "/bios/tags/picture";
  const choice = { bio, tag: work, title: commonsArtwork.title };

  expect((await app.visitor(path, choice)).status).toBe(401);
  expect((await bob(path, choice)).body.code).toBe("BIO_NOT_FOUND");
  expect((await alice(path, choice)).body.code).toBe("ARTWORK_TAG_UNAVAILABLE");
  expect((await alice("/bios/tags/add", { bio, tag: starter })).status).toBe(200);
  expect((await alice(path, { ...choice, tag: starter })).body.code).toBe("ARTWORK_TAG_UNAVAILABLE");
  expect(lookups).toEqual([]);

  for (const tag of [work, person]) {
    expect((await alice("/bios/tags/add", { bio, tag })).status).toBe(200);
    expect((await bob("/bios/tags/add", { bio: other, tag })).status).toBe(200);
  }
  expect((await alice(path, { ...choice, title: "https://example.com/photo.jpg" })).status).toBe(400);
  expect((await alice(path, { ...choice, picture: commonsArtwork.picture })).status).toBe(400);
  expect((await alice(path, { ...choice, title: "File:Missing.jpg" })).body.code).toBe("PICTURE_NOT_FOUND");
  expect((await alice("/bios/tags/favorite", { bio, tag: work, favorite: true })).status).toBe(200);
  expect((await alice(path, choice)).status).toBe(200);
  const saved = await alice(path, { ...choice, tag: person });
  expect(saved.status).toBe(200);
  expect(saved.body.card.tags).toEqual(expect.arrayContaining([
    expect.objectContaining({ tag: work, favorite: true, picture: null, artwork: commonsArtwork }),
    expect.objectContaining({ tag: person, favorite: false, picture: null, artwork: commonsArtwork }),
  ]));
  expect(lookups).toEqual(["File:Missing.jpg", commonsArtwork.title, commonsArtwork.title]);

  const otherCard = (await bob("/bios/view", { bio: other })).body.card;
  expect(otherCard.tags.map(({ artwork }: { artwork: unknown }) => artwork)).toEqual([null, null]);
  expect((await app.visitor("/tags/details", { tag: work })).body.picture).toBeNull();
  expect((await alice("/sharing/claim", { handle: "artwork-fan" })).status).toBe(200);
  expect((await alice("/sharing/display", { bio })).status).toBe(200);
  expect((await app.visitor("/cards/view", { handle: "artwork-fan" })).body.card).toEqual(saved.body.card);
  expect((await alice("/bios/tags/remove", { bio, tag: work })).status).toBe(200);
  const added = await alice("/bios/tags/add", { bio, tag: work });
  expect(added.body.card.tags).toContainEqual(expect.objectContaining({ tag: work, artwork: null, favorite: false }));
});

test("fandom actions require sign-in and missing fandom requests are deduplicated", async () => {
  const app = await startApp(database(), { fandomCatalog });
  for (const [path, payload] of [
    ["/fandoms/search", { text: "原神" }],
    ["/fandoms/add", { id: fandom.id }],
    ["/fandoms/request", { name: "A small independent series" }],
  ] as const) {
    const response = await app.visitor(path, payload);
    expect(response.status).toBe(401);
    expect(response.body.code).toBe("NOT_SIGNED_IN");
  }

  const alice = await app.person("alice");
  expect((await alice("/fandoms/add", { id: "https://example.com" })).status).toBe(400);
  expect((await alice("/fandoms/add", { id: "Q1234" })).body.code).toBe("FANDOM_NOT_FOUND");
  expect((await alice("/fandoms/request", { name: " " })).status).toBe(400);
  for (const name of [" Little   Indie Show ", "little indie show"]) {
    const response = await alice("/fandoms/request", { name });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ requested: true });
  }
  const requests = await database().collection("fandomcataloging.requests").find().toArray();
  expect(requests.map(({ name }) => name)).toEqual(["Little Indie Show"]);
  expect((await alice("/tags/suggest", { text: "Little Indie Show" })).body.tags).toEqual([]);
});

test("different catalog works with the same title get distinguishable shared tags", async () => {
  const film = { id: "Q100", name: "Avatar", description: "2009 film", aliases: [] };
  const game = { id: "Q200", name: "Avatar", description: "1979 video game", aliases: [] };
  const app = await startApp(database(), {
    fandomCatalog: {
      async search() { return [film, game]; },
      async get(id) { return [film, game].find((work) => work.id === id); },
    },
  });
  const alice = await app.person("alice");
  const results = await Promise.all([film, game].map(({ id }) => alice("/fandoms/add", { id })));
  expect(results.map(({ status }) => status)).toEqual([200, 200]);
  const { body } = await alice("/tags/suggest", { text: "Avatar", limit: 10 });
  expect(body.tags.map(({ name }: { name: string }) => name)).toEqual(["Avatar", "Avatar"]);
  const displayNames = body.tags.map(({ mainName }: { mainName: string }) => mainName).sort();
  expect(displayNames[0]).toBe("Avatar");
  expect(displayNames[1]).toMatch(/^Avatar \(\d{4} (?:film|video game)\)$/u);
});
