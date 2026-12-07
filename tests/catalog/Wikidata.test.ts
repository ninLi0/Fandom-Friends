import { expect, test } from "bun:test";
import { createWikidataCatalog } from "../../src/catalog/wikidata.ts";

const statement = (value: string | { id?: string; text?: string; time?: string; precision?: number }) => ({
  rank: "normal", mainsnak: { datavalue: { value } },
});

const series = {
  id: "Q100",
  labels: { en: { value: "Example Series" }, ja: { value: "みほん" }, "zh-hans": { value: "样本" } },
  descriptions: { en: { value: "Japanese anime television series" }, "zh-hans": { value: "日本电视动画" } },
  aliases: { en: [{ value: "EXAMPLE SERIES" }, { value: "Example" }] },
  claims: {
    P31: [statement({ id: "Q63952888" })],
    P1476: [statement({ text: "みほん" })],
    P577: [statement({ time: "+00000002025-01-02T00:00:00Z", precision: 11 })],
  },
};

test("Wikidata searches relevant languages and returns specific works with alternate titles", async () => {
  const spokenLanguages: string[] = [];
  const catalog = createWikidataCatalog({
    userAgent: "ExampleTest/1.0 (https://example.com)",
    async fetch(url, init) {
      expect(url.hostname).toBe("www.wikidata.org");
      expect(new Headers(init.headers).get("User-Agent")).toBe("ExampleTest/1.0 (https://example.com)");
      expect(init.signal).toBeInstanceOf(AbortSignal);
      if (url.searchParams.get("action") === "wbsearchentities") {
        spokenLanguages.push(url.searchParams.get("language")!);
        expect(url.searchParams.get("search")).toBe("样本");
        return Response.json({ search: [{ id: "Q200" }, { id: "Q100" }, { id: "Q300" }] });
      }
      expect(url.searchParams.get("ids")).toBe("Q200|Q100|Q300");
      return Response.json({ entities: {
        Q100: series,
        Q200: {
          id: "Q200",
          labels: { en: { value: "Unrelated author" } },
          descriptions: { en: { value: "writer of a novel" } },
          claims: { P31: [statement({ id: "Q5" })] },
        },
        Q300: { id: "Q300", labels: { en: { value: "Other item" } }, descriptions: { en: { value: "town" } } },
      } });
    },
  });

  expect(await catalog.search(" 样本 ")).toEqual([{
    id: "Q100",
    name: "Example Series",
    zhName: "样本",
    zhDescription: "日本电视动画",
    description: "Japanese anime television series · 2025",
    aliases: ["みほん", "样本", "Example"],
    qualifier: "Anime series, 2025",
    kind: "fandom",
  }]);
  expect(spokenLanguages).toEqual(["zh", "ja", "en"]);
});

test("Wikidata excludes wiki projects and entries for individual seasons", async () => {
  const catalog = createWikidataCatalog({
    async fetch(url) {
      if (url.searchParams.get("action") === "wbsearchentities") {
        return Response.json({ search: [{ id: "Q200" }, { id: "Q300" }, { id: "Q400" }, { id: "Q100" }] });
      }
      return Response.json({ entities: {
        Q100: series,
        Q200: {
          id: "Q200",
          labels: { en: { value: "Example task force" } },
          descriptions: { en: { value: "Sub-project of WikiProject Video games" } },
        },
        Q300: {
          id: "Q300",
          labels: { en: { value: "Example Series, season 1" } },
          descriptions: { en: { value: "season of television series" } },
        },
        Q400: {
          id: "Q400",
          labels: { en: { value: "Example Series, season 2" } },
          descriptions: { en: { value: "television series" } },
          claims: { P31: [statement({ id: "Q3464665" })] },
        },
      } });
    },
  });

  expect((await catalog.search("Example")).map(({ id }) => id)).toEqual(["Q100"]);
});

test("Wikidata validates IDs and resolves catalog redirects with the canonical ID", async () => {
  const requests: string[] = [];
  const catalog = createWikidataCatalog({
    async fetch(url) {
      const id = url.searchParams.get("ids")!;
      requests.push(id);
      if (id === "Q101") return Response.json({ entities: { Q101: { ...series, redirects: { from: "Q101", to: "Q100" } } } });
      return Response.json({ entities: { Q404: { id: "Q404", missing: "" } } });
    },
  });

  expect(await catalog.get("https://example.com/Q100")).toBeUndefined();
  expect((await catalog.get("Q101"))?.id).toBe("Q100");
  expect(await catalog.get("Q404")).toBeUndefined();
  expect(requests).toEqual(["Q101", "Q404"]);
});

test("Wikidata API errors are distinct from an empty search", async () => {
  const unavailable = createWikidataCatalog({
    fetch: async () => Response.json({ error: { code: "ratelimited" } }),
  });
  const empty = createWikidataCatalog({ fetch: async () => Response.json({ search: [] }) });

  await expect(unavailable.search("Example")).rejects.toThrow("unsuccessful response");
  expect(await empty.search("Example")).toEqual([]);
});

test("Wikidata labels characters and infers a fandom to confirm when the description names one", async () => {
  const character = {
    id: "Q200",
    labels: { en: { value: "Draco Malfoy" } },
    descriptions: { en: { value: "fictional character of the Harry Potter series" } },
    claims: { P31: [statement({ id: "Q3658341" })], P18: [statement("Character.png")] },
  };
  const catalog = createWikidataCatalog({
    async fetch(url) {
      expect(url.hostname).toBe("www.wikidata.org");
      if (url.searchParams.get("action") === "wbsearchentities") {
        return Response.json({ search: [{ id: "Q100" }, { id: "Q200" }, { id: "Q300" }] });
      }
      return Response.json({ entities: {
        Q100: series,
        Q200: character,
        Q300: { id: "Q300", labels: { en: { value: "Another character" } }, descriptions: { en: { value: "titular protagonist of The Example" } } },
      } });
    },
  });

  const results = await catalog.search("Potter");
  expect(results.map(({ kind }) => kind)).toEqual(["fandom", "character", "character"]);
  expect(results.slice(1).map(({ fandomName }) => fandomName)).toEqual(["Harry Potter", "The Example"]);
  expect(await catalog.get("Q200")).toEqual({
    id: "Q200", name: "Draco Malfoy", description: "fictional character of the Harry Potter series",
    aliases: [], kind: "character", fandomName: "Harry Potter",
  });
});

test("character and fandom text picks Princess Anna from other characters named Anna", async () => {
  const anna = {
    id: "Q15614636",
    labels: { en: { value: "Anna" } },
    aliases: { en: [{ value: "Princess Anna" }] },
    descriptions: { en: { value: "fictional character from Disney's Frozen franchise" } },
    claims: { P31: [statement({ id: "Q15632617" })] },
  };
  const otherAnna = {
    id: "Q200",
    labels: { en: { value: "Anna" } },
    descriptions: { en: { value: "animated character from Another Story" } },
  };
  const catalog = createWikidataCatalog({
    async fetch(url) {
      if (url.searchParams.get("action") === "wbsearchentities") {
        return Response.json({ search: url.searchParams.get("search")?.toLowerCase() === "anna"
          ? [{ id: otherAnna.id }, { id: anna.id }]
          : [] });
      }
      return Response.json({ entities: { [anna.id]: anna, [otherAnna.id]: otherAnna } });
    },
  });

  expect((await catalog.search("Anna Frozen")).map(({ id, kind, fandomName }) => ({ id, kind, fandomName }))).toEqual([
    { id: anna.id, kind: "character", fandomName: "Frozen" },
  ]);
  expect((await catalog.search("Anna")).map(({ id }) => id)).toEqual([otherAnna.id, anna.id]);
  expect(await catalog.search("Anna Unknown Franchise")).toEqual([]);
});

test("a multiword name and a fandom alias can match a character's linked work", async () => {
  const character = {
    id: "Q200",
    labels: { en: { value: "Hobbit Hero" } },
    aliases: { en: [{ value: "Sam Wise" }] },
    descriptions: { en: { value: "fictional character" } },
    claims: { P1441: [statement({ id: series.id })] },
  };
  const searches: Record<string, string> = { "Sam Wise": character.id, "Example Series": series.id };
  const catalog = createWikidataCatalog({
    async fetch(url) {
      if (url.searchParams.get("action") === "wbsearchentities") {
        const id = searches[url.searchParams.get("search") ?? ""];
        return Response.json({ search: id ? [{ id }] : [] });
      }
      const id = url.searchParams.get("ids");
      expect(id === series.id || id === character.id).toBe(true);
      const found = id === series.id ? series : character;
      return Response.json({ entities: { [found.id]: found } });
    },
  });

  expect(await catalog.search("Sam Wise Example")).toMatchObject([
    { id: character.id, kind: "character", fandomName: series.labels.en.value },
  ]);
  expect(await catalog.search("Example Series")).toMatchObject([{ id: series.id, kind: "fandom" }]);
});

test("Wikidata pairs a reusable Commons thumbnail with its verified license and plain credit", async () => {
  const catalog = createWikidataCatalog({
    async fetch(url) {
      if (url.hostname === "commons.wikimedia.org") {
        expect(url.searchParams.get("titles")).toBe("File:Series photo.jpg|File:Series logo.svg");
        const logo = "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Series_logo.svg/250px-Series_logo.svg.png?utm_source=commons.wikimedia.org";
        return Response.json({ query: { pages: [
          { title: "File:Series photo.jpg", imageinfo: [{
            url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Series_photo.jpg", mime: "image/jpeg",
            descriptionurl: "https://commons.wikimedia.org/wiki/File:Series_photo.jpg",
            extmetadata: { LicenseShortName: { value: "CC BY-NC 4.0" }, Artist: { value: "An artist" } },
          }] },
          { title: "File:Series logo.svg", imageinfo: [{
            thumburl: logo, thumbmime: "image/png", descriptionurl: "https://commons.wikimedia.org/wiki/File:Series_logo.svg",
            extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, Artist: { value: '<a href="https://example.com">Artist &amp; Co.</a>' } },
          }] },
        ] } });
      }
      return Response.json({ entities: { Q100: { ...series, claims: {
        ...series.claims, P18: [statement("Series photo.jpg")], P154: [statement("Series_logo.svg")],
      } } } });
    },
  });

  expect((await catalog.get("Q100"))?.picture).toEqual({
    url: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Series_logo.svg/250px-Series_logo.svg.png",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Series_logo.svg",
    credit: "Artist & Co. · CC BY-SA 4.0",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  });
});

test("Commons metadata failures leave fandom results available without images", async () => {
  const catalog = createWikidataCatalog({
    async fetch(url) {
      if (url.hostname === "commons.wikimedia.org") throw new Error("unavailable");
      return Response.json({ entities: { Q100: { ...series, claims: { ...series.claims, P18: [statement("Series.jpg")] } } } });
    },
  });

  const result = await catalog.get("Q100");
  expect(result?.name).toBe("Example Series");
  expect(result?.picture).toBeUndefined();
});

test("label backfill asks for language-tagged names by ID and skips items without Chinese", async () => {
  const catalog = createWikidataCatalog({
    async fetch(url) {
      expect(url.searchParams.get("props")).toBe("labels");
      expect(url.searchParams.get("ids")).toBe("Q100|Q101|Q102|Q103");
      expect(url.searchParams.get("languages")).toBe("zh-hans|zh-cn|zh");
      expect(url.searchParams.get("languagefallback")).toBe("1");
      return Response.json({ entities: {
        Q100: { id: "Q100", labels: { "zh-hans": { value: "样本", language: "zh-hans", "source-language": "zh" }, zh: { value: "樣本" } } },
        Q101: { id: "Q101", labels: { "zh-hans": { value: "Example", language: "en", "for-language": "zh-hans" } } },
        Q102: { id: "Q102", labels: { zh: { value: "角色" } } },
        Q103: { id: "Q103", missing: "" },
      } });
    },
  });
  expect(await catalog.chineseLabels(["Q100", "Q101", "Q102", "Q103"])).toEqual(new Map([["Q100", "样本"], ["Q102", "角色"]]));
});
