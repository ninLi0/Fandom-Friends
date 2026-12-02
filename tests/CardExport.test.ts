import { describe, expect, test } from "bun:test";
import { cardAsText, cardExportFilename } from "../src/web/card-export-text.ts";
import type { Catalog } from "../src/web/mvp-types.ts";

const catalog: Pick<Catalog, "tags"> = { tags: [
  { id: "pair", name: "Fern × Stark", category: "pairing", parents: [], aliases: [] },
  { id: "fandom", name: "葬送のフリーレン", category: "fandom", parents: [], aliases: [] },
  { id: "art", name: "Sketch swaps", category: "interest", parents: [], aliases: [] },
  { id: "not-selected", name: "Another draft's tag", category: "character", parents: [], aliases: [] },
] };

describe("bio text export", () => {
  test("includes current introduction and selected tags in card order, with starred emphasis", () => {
    const text = cardAsText({ displayName: "Maya", note: "Hello!\nLet’s draw together.", tagIds: ["art", "pair", "fandom"], starredTagIds: ["pair"] }, catalog);
    expect(text).toBe("Maya\n\nHello!\nLet’s draw together.\n\nMy fandoms: 葬送のフリーレン\n\nPairings I love: ★ Fern × Stark\n\nLet’s connect over: Sketch swaps\n\n★ = starred favorite");
    expect(text).not.toContain("Another draft");
  });

  test("does not serialize account contacts, internal identifiers, or private draft names", () => {
    const draft = { id: "internal-id", name: "Private planning", displayName: "Maya", note: "", tagIds: ["fandom"], contacts: { discord: "private-user" }, starredTagIds: ["not-selected"] };
    expect(cardAsText(draft, catalog)).toBe("Maya\n\nMy fandoms: 葬送のフリーレン");
  });

  test("a blank introduction remains copyable without empty groups or unresolved tag IDs", () => {
    expect(cardAsText({ displayName: " ", note: "", tagIds: ["missing"] }, catalog)).toBe("My fandom bio");
  });

  test("public Do Not Interact labels remain a separate section", () => {
    expect(cardAsText({ displayName: "Maya", note: "", tagIds: ["fandom"], boundaries: ["Spoilers", "Unsolicited advice"] }, catalog)).toBe("Maya\n\nMy fandoms: 葬送のフリーレン\n\nDo Not Interact: Spoilers, Unsolicited advice");
  });

  test("download filenames retain unicode names and remove filesystem control characters", () => {
    expect(cardExportFilename('  Fern/スターク:*?  ')).toBe("Fern-スターク----bio.png");
    expect(cardExportFilename("   ")).toBe("Fandom Friends-bio.png");
    expect(cardExportFilename("a".repeat(100))).toHaveLength(78);
  });
});
