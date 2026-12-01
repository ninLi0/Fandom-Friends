import { expect, test } from "bun:test";
import type { FandomCandidate, FandomCatalog } from "../../src/catalog/wikidata.ts";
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

test("search is read-only and a confirmed fandom can be shared and found by an alias", async () => {
  const app = await startApp(database(), { fandomCatalog });
  const alice = await app.person("alice");
  const bob = await app.person("bob");

  const { status, body } = await alice("/fandoms/search", { text: " 原神 " });
  expect(status).toBe(200);
  expect(body).toEqual({ candidates: [{ id: fandom.id, name: fandom.name, description: fandom.description }] });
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
