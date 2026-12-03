/**
 * The AniList picture source, read from AniList's real replies to the adapter's own queries.
 * The fixtures were recorded from https://graphql.anilist.co on December 2, 2026; no test calls AniList.
 */
import { expect, test } from "bun:test";
import { aniListArtwork, aniListSearchResults, searchAniListPictures, verifyAniListPicture } from "../../src/catalog/anilist.ts";
import { isCatalogArtwork, isPictureChoice } from "../../src/catalog/picture.ts";

type Recorded = { status: number; body: { data?: Record<string, unknown> | null } };
const fixture = async (name: string): Promise<Recorded> => Bun.file(new URL(`./fixtures/${name}.json`, import.meta.url)).json();

/** A fetch that answers with one recorded reply and remembers what it was asked. */
function replay(recorded: Recorded, asked: { url: string; init: RequestInit }[] = []) {
  return async (url: URL, init: RequestInit) => {
    asked.push({ url: url.href, init });
    return Response.json(recorded.body, { status: recorded.status });
  };
}

const frierenAnime = {
  title: "AniList:anime/154587",
  label: "Frieren: Beyond Journey’s End (anime)",
  picture: {
    url: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx154587-qQTzQnEJJ3oB.jpg",
    sourceUrl: "https://anilist.co/anime/154587",
    credit: "AniList",
  },
};

test("a search reply gives anime, manga, and characters in turn, each with a typed title, label, and AniList links", async () => {
  const results = aniListSearchResults((await fixture("anilist-search-frieren")).body.data);
  expect(results.map(({ title }) => title)).toEqual([
    "AniList:anime/154587", "AniList:manga/118586", "AniList:character/176754",
    "AniList:anime/209939", "AniList:manga/173310",
    "AniList:anime/170068", "AniList:manga/220518",
    "AniList:anime/182255", "AniList:manga/179850",
  ]);
  expect(results[0]).toEqual(frierenAnime);
  expect(results[2]).toEqual({
    title: "AniList:character/176754",
    label: "Frieren",
    picture: {
      url: "https://s4.anilist.co/file/anilistcdn/character/large/b176754-PCnpqIOkjhFk.png",
      sourceUrl: "https://anilist.co/character/176754",
      credit: "AniList",
    },
  });
  // A work without an English title is labelled by its romanized one.
  expect(results[3]?.label).toBe("Sousou no Frieren 3rd Season (anime)");
  expect(results.every(isPictureChoice)).toBe(true);
  expect(results.every(({ label, ...artwork }) => label && isCatalogArtwork(artwork))).toBe(true);
});

test("adult works, the wrong kind, other image hosts, and AniList's placeholder image are left out", async () => {
  const data = (await fixture("anilist-search-frieren")).body.data as { anime: { media: Record<string, unknown>[] } };
  const entry = data.anime.media[0]!;
  expect(aniListArtwork("anime", entry)).toEqual(frierenAnime);
  expect(aniListArtwork("anime", { ...entry, isAdult: true })).toBeUndefined();
  expect(aniListArtwork("manga", entry)).toBeUndefined();
  expect(aniListArtwork("anime", { ...entry, coverImage: { large: "https://example.com/cover.jpg" } })).toBeUndefined();
  expect(aniListArtwork("anime", { ...entry, coverImage: { large: "http://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/x.jpg" } })).toBeUndefined();
  expect(aniListArtwork("character", {
    id: 1, siteUrl: "https://anilist.co/character/1", name: { full: "Nobody" },
    image: { large: "https://s4.anilist.co/file/anilistcdn/character/large/default.jpg" }, media: { nodes: [] },
  })).toBeUndefined();
  expect(aniListArtwork("character", {
    id: 2, siteUrl: "https://anilist.co/character/2", name: { full: "Someone" },
    image: { large: "https://s4.anilist.co/file/anilistcdn/character/large/b2-x.png" }, media: { nodes: [{ isAdult: true }] },
  })).toBeUndefined();
  // A page that is not the entry's own is replaced by the entry's address.
  expect(aniListArtwork("anime", { ...entry, siteUrl: "https://example.com/anime/154587" })?.picture.sourceUrl)
    .toBe("https://anilist.co/anime/154587");
});

test("one search is one POST to AniList with the text, a signal, and no personal data", async () => {
  const asked: { url: string; init: RequestInit }[] = [];
  const controller = new AbortController();
  const results = await searchAniListPictures("  frieren ", {
    fetch: replay(await fixture("anilist-search-frieren"), asked), signal: controller.signal, userAgent: "FandomFriendsTest/1.0",
  });
  expect(results).toHaveLength(9);
  expect(asked).toHaveLength(1);
  expect(asked[0]?.url).toBe("https://graphql.anilist.co/");
  expect(asked[0]?.init.method).toBe("POST");
  expect(asked[0]?.init.signal).toBe(controller.signal);
  expect(JSON.parse(String(asked[0]?.init.body)).variables).toEqual({ search: "frieren" });
  expect(new Headers(asked[0]?.init.headers).get("User-Agent")).toBe("FandomFriendsTest/1.0");

  expect(await searchAniListPictures("zzqxjv nothing matches this", { fetch: replay(await fixture("anilist-search-none")) })).toEqual([]);
  expect(await searchAniListPictures("   ", { fetch: async () => { throw new Error("not asked"); } })).toEqual([]);
});

test("a search fails when AniList is busy, refuses, or cannot be reached", async () => {
  await expect(searchAniListPictures("frieren", { fetch: async () => Response.json({ errors: [{ message: "Too Many Requests." }], data: null }, { status: 429 }) }))
    .rejects.toThrow("HTTP 429");
  await expect(searchAniListPictures("frieren", { fetch: async () => new Response("<html>down</html>", { status: 503 }) }))
    .rejects.toThrow("HTTP 503");
  await expect(searchAniListPictures("frieren", { fetch: async () => { throw new TypeError("network down"); } }))
    .rejects.toThrow("network down");
});

test("a chosen entry is fetched again by its kind and id; a missing or mismatched one is not accepted", async () => {
  const asked: { url: string; init: RequestInit }[] = [];
  expect(await verifyAniListPicture("AniList:anime/154587", { fetch: replay(await fixture("anilist-media-154587"), asked) }))
    .toEqual(frierenAnime.picture);
  const request = JSON.parse(String(asked[0]?.init.body));
  expect(request.variables).toEqual({ id: 154587 });
  expect(request.query).toContain("Media(id: $id)");

  expect(await verifyAniListPicture("AniList:character/176754", { fetch: replay(await fixture("anilist-character-176754")) }))
    .toEqual({
      url: "https://s4.anilist.co/file/anilistcdn/character/large/b176754-PCnpqIOkjhFk.png",
      sourceUrl: "https://anilist.co/character/176754",
      credit: "AniList",
    });
  expect(await verifyAniListPicture("AniList:anime/999999999", { fetch: replay(await fixture("anilist-media-missing")) })).toBeUndefined();
  // The anime reply does not answer for a manga with the same id, nor for another anime.
  expect(await verifyAniListPicture("AniList:manga/154587", { fetch: replay(await fixture("anilist-media-154587")) })).toBeUndefined();
  expect(await verifyAniListPicture("AniList:anime/1", { fetch: replay(await fixture("anilist-media-154587")) })).toBeUndefined();
  for (const title of ["File:Frieren.jpg", "AniList:staff/1", "anilist:anime/154587", "AniList:anime/0"]) {
    expect(await verifyAniListPicture(title, { fetch: async () => { throw new Error("not asked"); } })).toBeUndefined();
  }
  await expect(verifyAniListPicture("AniList:anime/154587", { fetch: async () => new Response("", { status: 500 }) })).rejects.toThrow();
});

test("the card credits an AniList picture like the starter pictures, linking to its own page, with no licence", async () => {
  const { catalogPictureCredit } = await import("../../src/web/card-pictures.ts");
  expect(catalogPictureCredit(frierenAnime.picture)).toBe(
    'Picture from <a href="https://anilist.co/anime/154587" target="_blank" rel="noopener noreferrer">AniList</a>',
  );
  expect(catalogPictureCredit({ ...frierenAnime.picture, url: "https://example.com/cover.jpg" })).toBe("");
});
