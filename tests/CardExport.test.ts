import { describe, expect, test } from "bun:test";
import { cardAsText, cardExportFilename } from "../src/web/card-export-text.ts";
import type { Catalog } from "../src/web/mvp-types.ts";
import { renderCard } from "../src/web/mvp-card.ts";
import { personalPicture } from "../src/web/personal-picture.ts";
import { maxBioPictures } from "../src/pictures.ts";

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

describe("foil card integration", () => {
  const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";
  const fullCatalog: Catalog = { ...catalog, templates: [], fonts: [], palettes: [] };
  const base = { displayName: "Maya", note: "Hello!", tagIds: ["art", "fandom"], starredTagIds: ["art"], look: { template: "poster", layout: "poster", font: "Sans", palette: "Ocean" } };

  test("keeps foil layouts, stable hooks, public boundaries and credited favorite uploads together", () => {
    for (const layout of ["poster", "columns", "minimal"]) {
      const markup = renderCard({ ...base, look: { ...base.look, layout }, handle: "maya", listed: true,
        boundaries: ["Unmarked <spoilers>"],
        pictures: [{ tag: "art", url: image, credit: 'Maya & "friends"' }],
      }, fullCatalog);
      expect(markup).toContain('class="fan-card" data-bio-card');
      expect(markup).toContain('class="fc-paper" data-card-content');
      expect(markup).toContain('class="fc-head" data-card-identity');
      expect(markup).toContain('class="fc-foil"');
      expect(markup).toContain("open to new friends");
      expect(markup).toContain("/u/maya");
      expect(markup).toContain("Do Not Interact");
      expect(markup).toContain("Unmarked &lt;spoilers&gt;");
      expect(markup).toContain(`src="${image}"`);
      expect(markup).toContain("Maya &amp; &quot;friends&quot;");
    }
  });

  test("only favorites expose linked art, while all chosen tags remain visible", () => {
    const fandom: Catalog = { ...fullCatalog, tags: [{ id: "frieren", name: "Frieren", category: "character", parents: [], aliases: [] }] };
    const selected = { ...base, tagIds: ["frieren"] };
    const plain = renderCard({ ...selected, starredTagIds: [] }, fandom);
    const favorite = renderCard({ ...selected, starredTagIds: ["frieren"] }, fandom);
    expect(plain).toContain("Frieren");
    expect(plain).not.toContain("<img");
    expect(plain).toContain('class="fc-art"');
    expect(favorite).toContain('class="fc-pic"');
    expect(favorite).toContain('class="fc-av"');
    expect(favorite).toContain('aria-label="Current favorite"');
  });

  test("limits personal art and hides images for removed or unstarred tags", () => {
    const tags: Catalog["tags"] = Array.from({ length: 7 }, (_, i) => ({ id: `art-${i}`, name: `Sketch ${i}`, category: "interest", parents: [], aliases: [] }));
    const pictures = tags.map(tag => ({ tag: tag.id, url: image, credit: tag.name }));
    const markup = renderCard({ ...base, tagIds: tags.map(tag => tag.id), starredTagIds: tags.map(tag => tag.id), pictures }, { ...fullCatalog, tags });
    expect(markup.match(/data-personal-picture/g)?.length).toBe(maxBioPictures);
    const unstarred = renderCard({ ...base, starredTagIds: [], pictures: [{ tag: "art", url: image, credit: "Hidden art credit" }] }, fullCatalog);
    expect(unstarred).not.toContain("data-personal-picture");
    expect(unstarred).not.toContain("Hidden art credit");
    const removed = renderCard({ ...base, tagIds: [], pictures: [{ tag: "art", url: image, credit: "Removed tag credit" }] }, fullCatalog);
    expect(removed).not.toContain("Removed tag credit");
  });

  test("private account fields and unsafe uploaded sources never enter card markup", () => {
    const draft = { ...base, contacts: { discord: "private-user", links: ["https://private.example"] }, name: "Private planning", pictures: [{ tag: "art", url: "javascript:alert(1)", credit: "Unsafe" }] };
    const markup = renderCard(draft, fullCatalog);
    expect(markup).not.toContain("private-user");
    expect(markup).not.toContain("private.example");
    expect(markup).not.toContain("Private planning");
    expect(markup).not.toContain("javascript:");
    expect(personalPicture({ tag: "art", url: "https://remote.example/upload.png", credit: "Unsafe" }, "Sketch")).toBe("");
  });
});
