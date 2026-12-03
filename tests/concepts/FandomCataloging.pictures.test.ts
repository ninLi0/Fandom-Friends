/**
 * Picture search and lookup with both sources, AniList and Wikimedia Commons, against a fake catalog.
 */
import { describe, expect, test } from "bun:test";
import type { CatalogPicture } from "../../src/catalog/commons.ts";
import type { PictureChoice, PictureSource } from "../../src/catalog/picture.ts";
import type { FandomCatalog } from "../../src/catalog/wikidata.ts";
import { FandomCataloging, PictureNotFound } from "../../src/concepts/FandomCataloging/FandomCataloging.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

const commons: PictureChoice = {
  title: "File:Frieren cover.jpg",
  picture: {
    url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/Frieren_cover.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Frieren_cover.jpg",
    credit: "Artist · CC BY-SA 4.0",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
};
const anime: PictureChoice = {
  title: "AniList:anime/154587",
  label: "Frieren: Beyond Journey’s End (anime)",
  picture: {
    url: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/medium/bx154587-qQTzQnEJJ3oB.jpg",
    sourceUrl: "https://anilist.co/anime/154587",
    credit: "AniList",
  },
};
const character: PictureChoice = {
  title: "AniList:character/176754",
  label: "Frieren",
  picture: {
    url: "https://s4.anilist.co/file/anilistcdn/character/large/b176754-PCnpqIOkjhFk.png",
    sourceUrl: "https://anilist.co/character/176754",
    credit: "AniList",
  },
};

/** A catalog that answers each source from a list and each title from a map, and remembers what it was asked. */
function catalog(answers: Partial<Record<PictureSource, PictureChoice[]>>, pictures: Record<string, CatalogPicture> = {}) {
  const asked: { searches: [string, PictureSource | undefined][]; lookups: string[] } = { searches: [], lookups: [] };
  const fake: FandomCatalog = {
    search: async () => [],
    get: async () => undefined,
    async searchPictures(text, source) {
      asked.searches.push([text, source]);
      return answers[source ?? "commons"] ?? [];
    },
    async getPicture(title) {
      asked.lookups.push(title);
      return pictures[title];
    },
  };
  return { concept: new FandomCataloging(database(), fake), asked };
}

describe("FandomCataloging pictures", () => {
  test("searchPictures asks the named source and keeps only valid choices, labels included", async () => {
    const { concept, asked } = catalog({
      anilist: [
        anime,
        character,
        // Not AniList's image host, a page that is not the entry's, a credit that is not AniList's, a blank label.
        { ...anime, title: "AniList:anime/1", picture: { ...anime.picture, url: "https://example.com/cover.jpg" } },
        { ...anime, title: "AniList:anime/2" },
        { ...character, picture: { ...character.picture, credit: "Someone else" } },
        { ...character, label: " " },
        // A Commons file is a Commons choice, not an AniList one, but either is a valid answer.
        commons,
      ],
      commons: [commons, { ...commons, picture: { ...commons.picture, url: "https://s4.anilist.co/file/anilistcdn/character/large/b1-x.png" } }],
    });
    expect(await concept.searchPictures({ text: "  Frieren ", source: "anilist" })).toEqual({ pictures: [anime, character, commons] });
    expect(await concept.searchPictures({ text: "Frieren", source: "commons" })).toEqual({ pictures: [commons] });
    expect(asked.searches).toEqual([["Frieren", "anilist"], ["Frieren", "commons"]]);
  });

  test("searchPictures answers at most twelve choices", async () => {
    const many = Array.from({ length: 15 }, (_, index) => ({
      ...anime,
      title: `AniList:anime/${index + 1}`,
      picture: { ...anime.picture, sourceUrl: `https://anilist.co/anime/${index + 1}` },
    }));
    const { concept } = catalog({ anilist: many });
    expect((await concept.searchPictures({ text: "Frieren", source: "anilist" })).pictures).toEqual(many.slice(0, 12));
  });

  test("lookUpPicture fetches an AniList entry or a Commons file again and returns the artwork without its label", async () => {
    const { concept, asked } = catalog({}, {
      [anime.title]: anime.picture,
      [character.title]: character.picture,
      [commons.title]: commons.picture,
      // The catalog answers with another entry's page for this title.
      "AniList:manga/118586": { ...anime.picture, sourceUrl: "https://anilist.co/anime/154587" },
    });
    expect(await concept.lookUpPicture({ title: anime.title, target: "tag-1" }))
      .toEqual({ target: "tag-1", artwork: { title: anime.title, picture: anime.picture } });
    expect(await concept.lookUpPicture({ title: character.title, target: "tag-2" }))
      .toEqual({ target: "tag-2", artwork: { title: character.title, picture: character.picture } });
    expect(await concept.lookUpPicture({ title: commons.title, target: "tag-3" }))
      .toEqual({ target: "tag-3", artwork: commons });
    for (const title of ["AniList:anime/999", "AniList:manga/118586", "File:Missing.jpg"]) {
      expect(await refusal(() => concept.lookUpPicture({ title, target: "tag-1" }))).toBeInstanceOf(PictureNotFound);
    }
    expect(asked.lookups).toEqual([anime.title, character.title, commons.title, "AniList:anime/999", "AniList:manga/118586", "File:Missing.jpg"]);
  });

  test("a Commons title with an AniList picture, or the reverse, is not accepted", async () => {
    const { concept } = catalog({}, { [commons.title]: anime.picture, [anime.title]: commons.picture });
    expect(await refusal(() => concept.lookUpPicture({ title: commons.title, target: "tag-1" }))).toBeInstanceOf(PictureNotFound);
    expect(await refusal(() => concept.lookUpPicture({ title: anime.title, target: "tag-1" }))).toBeInstanceOf(PictureNotFound);
  });
});
