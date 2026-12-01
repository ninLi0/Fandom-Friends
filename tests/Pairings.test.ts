import { describe, expect, test } from "bun:test";
import { resolvePairing, suggestPairings } from "../src/pairings.ts";
import type { SeedCharacter } from "../src/seed/vocabulary.ts";

describe("on-demand pairing suggestions", () => {
  test("both character orders and common separators produce one canonical pairing", () => {
    for (const text of ["Fern Stark", "stark fern", "STARK/FERN", "Fern × Stark", "Fern×Stark", "Stark X Fern"]) {
      expect(suggestPairings(text).map(({ name, characters }) => ({ name, characters })))
        .toEqual([{ name: "Fern/Stark", characters: ["Fern", "Stark"] }]);
    }
  });

  test("handles multiword names, other languages, diacritics, and Frieren's shorter pairing name", () => {
    expect(suggestPairings("Aura the Guillotine   Fern")[0]?.name).toBe("Fern/Aura");
    expect(suggestPairings("フェルン／シュタルク")[0]?.name).toBe("Fern/Stark");
    expect(suggestPairings("land ubel")[0]?.name).toBe("Übel/Land");
    expect(suggestPairings("フリーレン ヒンメル")[0]?.characters).toEqual(["Frieren (character)", "Himmel"]);
  });

  test("creates searchable aliases for legacy spelling and the new space-based search", () => {
    expect(suggestPairings("Ubel Land")[0]?.aliases).toEqual(expect.arrayContaining([
      "Land/Übel", "Übel × Land", "Ubel/Land", "Übel Land", "Land Ubel", "ユーベル ラント",
    ]));
  });

  test("only returns distinct characters and deduplicates alternate splits", () => {
    const catalog: SeedCharacter[] = [
      { name: "First", alsoCalled: ["A", "A B"], under: ["Series"] },
      { name: "Second", alsoCalled: ["C", "B C"], under: ["Series"] },
      { name: "Other", under: ["Different series"] },
    ];
    expect(suggestPairings("A B C", catalog).map(({ name }) => name)).toEqual(["First/Second"]);
    expect(suggestPairings("First Other", catalog).map(({ name }) => name)).toEqual(["First/Other"]);
    expect(suggestPairings("First A", catalog)).toEqual([]);
    expect(suggestPairings("First Sec", catalog)).toEqual([]);
    expect(suggestPairings("x".repeat(201), catalog)).toEqual([]);
  });

  test("caps ambiguous results", () => {
    const catalog: SeedCharacter[] = Array.from({ length: 10 }, (_, index) => ({
      name: `Character ${index}`, alsoCalled: ["Character"], under: ["Series"],
    }));
    const names = suggestPairings("Character Character", catalog).map(({ name }) => name);
    expect(names).toHaveLength(6);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("pairing confirmation", () => {
  test("uses exact canonical names to validate the choice", () => {
    expect(resolvePairing(["Himmel", "Frieren (character)"])).toEqual(suggestPairings("Himmel Frieren")[0]);
    for (const names of [["Frieren", "Himmel"], ["Fern", "fern"], ["Fern", "Fern"], ["Fern", "Stark", "Himmel"]]) {
      expect(resolvePairing(names)).toBeUndefined();
    }
  });
});
