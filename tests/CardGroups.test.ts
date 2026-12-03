/** Which group a tag shows in on a bio card and in the editor: src/web/card.ts decides it from what the tag lies under. */
import { expect, test } from "bun:test";
import { cardTagGroup, groupCardTags } from "../src/web/card.ts";

type Input = Parameters<typeof cardTagGroup>[0];
const parent = (tag: string, name: string, direct = true) => ({ tag, name, direct });
/** Tag identities are branded strings; plain ones stand in for them here. */
const group = (tag: string, under: ReturnType<typeof parent>[]) => cardTagGroup({ tag, under } as unknown as Input);
const frieren = parent("t-frieren", "Frieren");
const meshi = parent("t-meshi", "Dungeon Meshi");

test("a hand-built character under two fandoms is a character, and a pairing is a tag under characters", () => {
  expect(group("t-fern", [frieren])).toBe("character");
  expect(group("t-fern", [frieren, meshi])).toBe("character");
  expect(group("t-fern", [frieren, parent("source:wikidata:Q15228", "The Lord of the Rings")])).toBe("character");
  // Fern/Stark lies under two characters, which shows as Frieren above them.
  expect(group("t-fern-stark", [parent("t-fern", "Fern"), parent("t-stark", "Stark"), parent("t-frieren", "Frieren", false)])).toBe("pairing");
  // Two imported characters with no fandom of their own still make a pairing.
  expect(group("t-pair", [parent("source:wikidata-character:Q1", "Gandalf"), parent("source:wikidata-character:Q2", "Bilbo Baggins")])).toBe("pairing");
  expect(group("t-frieren", [])).toBe("fandom");
  expect(group("t-cosplay", [parent("t-interests", "Interests")])).toBe("interest");
});

test("an imported tag's source decides its group, whatever it lies under", () => {
  const twoFandoms = [parent("source:wikidata:Q15228", "The Lord of the Rings"), parent("source:wikidata:Q74287", "The Hobbit")];
  expect(group("source:wikidata-character:Q177499", twoFandoms)).toBe("character");
  expect(group("source:pairing:Q1+Q2", twoFandoms)).toBe("pairing");
  expect(group("source:wikidata:Q15228", [])).toBe("fandom");
});

test("the card puts a character under two fandoms with the characters", () => {
  const tag = (id: string, name: string, under: ReturnType<typeof parent>[]) =>
    ({ tag: id, name, under, picture: null, artwork: null, favorite: false }) as unknown as Parameters<typeof groupCardTags>[0][number];
  const groups = groupCardTags([
    tag("t-frieren", "Frieren", []),
    tag("t-meshi", "Dungeon Meshi", []),
    tag("t-fern", "Fern", [frieren, meshi]),
  ]);
  expect(groups.map(({ key, tags }) => [key, tags.map(({ name }) => name)])).toEqual([
    ["fandom", ["Frieren", "Dungeon Meshi"]],
    ["character", ["Fern"]],
  ]);
});
