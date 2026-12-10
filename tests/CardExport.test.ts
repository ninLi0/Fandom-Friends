import { describe, expect, test } from "bun:test";
import { cardAsText, cardExportFilename } from "../src/web/card-export-text.ts";
import type { Catalog } from "../src/web/mvp-types.ts";
import { renderCard } from "../src/web/mvp-card.ts";
import { renderEditorPreview } from "../src/web/editor-view.ts";
import { personalPicture } from "../src/web/personal-picture.ts";
import { maxBioPictures } from "../src/pictures.ts";
import { renderCardPictures } from "../src/web/card-pictures.ts";
import { getLanguage, setLanguage } from "../src/web/i18n.ts";

const catalog: Pick<Catalog, "tags"> = { tags: [
  { id: "pair", name: "Fern × Stark", category: "pairing", parents: [], aliases: [] },
  { id: "fandom", name: "葬送のフリーレン", category: "fandom", parents: [], aliases: [] },
  { id: "art", name: "Sketch swaps", category: "interest", parents: [], aliases: [] },
  { id: "not-selected", name: "Another draft's tag", category: "character", parents: [], aliases: [] },
] };

describe("bio text export", () => {
  test("switching languages uses each selected tag's own label on the card and in copied text", () => {
    const tags: Catalog["tags"] = [
      { id: "series", name: "Frieren", zhName: "葬送的芙莉莲", category: "fandom", parents: [], aliases: [] },
      { id: "elf", name: "Frieren (character)", zhName: "芙莉莲", category: "character", parents: [], aliases: [] },
      { id: "fern", name: "Fern", zhName: "菲伦", category: "character", parents: [], aliases: [] },
      { id: "ship", name: "Fern/Stark", zhName: "菲伦/休塔尔克", category: "pairing", parents: [], aliases: [] },
      { id: "other", name: "Frieren", category: "interest", parents: [], aliases: [] },
    ];
    const source = { tags, templates: [], fonts: [], palettes: [] };
    const bio = { displayName: "Frieren", note: "Favorite characters", tagIds: ["series", "elf", "fern", "ship", "other"], starredTagIds: ["elf"], boundaries: ["剧透", "盗图"],
      look: { template: "snapshot", layout: "snapshot", font: "Sans", palette: "Ocean" } };
    const previous = getLanguage();
    try {
      setLanguage("zh-Hans");
      const markup = renderCard(bio, source);
      expect(markup).toContain('>葬送的芙莉莲</span>');
      expect(markup).toContain('>芙莉莲</span>、<span class="fc-tag">菲伦</span>');
      expect(markup).toContain('剧透、</li><li class="fc-tag">盗图</li>');
      const sections = cardAsText(bio, source).split("\n\n");
      expect(sections.slice(0, 2)).toEqual(["Frieren", "Favorite characters"]);
      expect(sections).toContain("我喜欢的角色：★ 芙莉莲、菲伦");
      expect(sections).toContain("cp：菲伦/休塔尔克");
      expect(sections).toContain("雷点：剧透、盗图");
      expect(sections.some(section => section.endsWith("：Frieren"))).toBe(true);
      setLanguage("en");
      expect(cardAsText(bio, source)).toContain("Favorite characters: ★ Frieren, Fern");
      expect(bio.tagIds).toEqual(["series", "elf", "fern", "ship", "other"]);
    } finally {
      setLanguage(previous);
    }
  });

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

  test("empty cards localize the tag prompt and show private picture instructions in the editor", () => {
    const draft = {
      id: null, name: "Draft", displayName: "", note: "", tagIds: [], starredTagIds: [], boundaries: [], pictures: [],
      artwork: new Map(), templateId: "poster", font: null, palette: null,
    };
    const source = { ...fullCatalog, templates: [{ ...base.look, id: "poster", name: "Poster" }] };
    const textIn = (markup: string, selector: string) => {
      const pieces: string[] = [];
      new HTMLRewriter().on(selector, { text(node) { if (node.text.trim()) pieces.push(node.text.trim()); } }).transform(markup);
      return pieces.join(" ");
    };
    const previous = getLanguage();
    try {
      for (const language of ["en", "zh-Hans"] as const) {
        setLanguage(language);
        const preview = renderEditorPreview(draft, source, null);
        const publicCard = renderCard({ ...draft, look: base.look }, source);
        const prompt = language === "en" ? "A favorite character. A niche pairing. Add some tags and make yourself at home." : "加上几个标签，让同好认识你。";
        for (const markup of [preview, publicCard]) expect(textIn(markup, ".fc-empty")).toBe(prompt);
        const hint = textIn(preview, ".fc-picture-hint[data-card-export-private]");
        expect(hint).toMatch(language === "en" ? /tag/i : /标签/);
        expect(hint).toMatch(language === "en" ? /choose|pick|select/i : /选|挑/);
        expect(hint).toMatch(language === "en" ? /upload/i : /上传/);
        expect(publicCard).not.toContain("fc-picture-hint");
      }
    } finally {
      setLanguage(previous);
    }
  });

  test("Favorite characters omits the character suffix in the card and copied bio", () => {
    const tags: Catalog["tags"] = [
      { id: "frieren", name: "Frieren (character)", category: "character", parents: [], aliases: [] },
      { id: "harry", name: "Harry Potter (character)", category: "character", parents: [], aliases: [] },
      { id: "rem", name: "Rem (Death Note)", category: "character", parents: [], aliases: [] },
      { id: "study", name: "Art study (character)", category: "interest", parents: [], aliases: [] },
    ];
    const draft = { ...base, tagIds: tags.map(tag => tag.id), starredTagIds: ["frieren"] };
    const markup = renderCard(draft, { ...fullCatalog, tags });
    expect(markup).toContain("★</span>Frieren</span>");
    expect(markup).toContain('class="fc-tag">Harry Potter</span>');
    expect(markup).toContain('class="fc-tag">Rem (Death Note)</span>');
    expect(markup).toContain('class="fc-tag">Art study (character)</span>');
    expect(cardAsText(draft, { tags })).toContain("Favorite characters: ★ Frieren, Harry Potter, Rem (Death Note)");
    expect(tags[0]!.name).toBe("Frieren (character)");
  });

  test("inline layouts punctuate tag lists and identify favorites, including on older saved bios", () => {
    const tags: Catalog["tags"] = ["Fern", "Stark"].map(name => ({ id: name, name, category: "character", parents: [], aliases: [] }));
    const render = (layout: string) => renderCard({
      ...base, look: { ...base.look, layout }, tagIds: ["Fern", "Stark"], starredTagIds: ["Stark"],
      boundaries: ["Spoilers", "Leaks"],
    }, { ...fullCatalog, tags });
    for (const [layout, style] of Object.entries({ columns: "bold", "Two columns": "bold", ticket: "bold", snapshot: "underline", minimal: "highlight", Spotlight: "highlight" })) {
      const markup = render(layout);
      expect(markup).toContain(`data-inline-tags="${style}"`);
      expect(markup).toContain('class="fc-favorite-label">Current favorite, </span>Stark</span>, <span class="fc-tag">Fern</span></div>');
      expect(markup).toContain('Spoilers, </li><li class="fc-tag">Leaks</li>');
      expect(markup).not.toContain('class="fc-star"');
    }
    for (const layout of ["poster", "badge", "unknown"]) {
      const markup = render(layout);
      expect(markup).not.toContain("data-inline-tags");
      expect(markup).toContain('aria-label="Current favorite">★</span>Stark</span><span class="fc-tag">Fern</span>');
    }
  });

  test("keeps foil layouts, stable hooks, public boundaries and credited favorite uploads together", () => {
    for (const layout of ["poster", "columns", "minimal"]) {
      const markup = renderCard({ ...base, look: { ...base.look, layout }, handle: "maya",
        boundaries: ["Unmarked <spoilers>"],
        pictures: [{ tag: "art", url: image, credit: 'Maya & "friends"' }],
      }, fullCatalog);
      expect(markup).toContain('class="fan-card" data-bio-card');
      expect(markup).toContain('class="fc-paper" data-card-content');
      expect(markup).toContain('class="fc-head" data-card-identity');
      expect(markup).toContain('class="fc-foil"');
      expect(markup).not.toContain("open to new friends");
      expect(markup).toContain("@maya");
      expect(markup).not.toContain("/u/maya");
      expect(markup).toContain("</svg>Do Not Interact</h3>");
      expect(markup).toContain("Unmarked &lt;spoilers&gt;");
      expect(markup).toContain(`src="${image}"`);
      expect(markup).toContain("Maya &amp; &quot;friends&quot;");
    }
  });

  test("a star marks a current favorite without hiding any other tag's artwork", () => {
    const fandom: Catalog = { ...fullCatalog, tags: [
      { id: "frieren", name: "Frieren", category: "character", parents: [], aliases: [] },
      { id: "fern", name: "Fern", category: "character", parents: [], aliases: [] },
      { id: "art", name: "Sketch swaps", category: "interest", parents: [], aliases: [] },
    ] };
    const selected = { ...base, tagIds: ["frieren", "fern", "art"] };
    const plain = renderCard({ ...selected, starredTagIds: [] }, fandom);
    const favorite = renderCard({ ...selected, starredTagIds: ["frieren"] }, fandom);
    expect(plain).toContain("Frieren");
    expect(plain.match(/<img/g)?.length).toBe(2);
    expect(plain).toContain('class="fc-art"');
    expect(favorite.match(/<img/g)?.length).toBe(2);
    expect(favorite).toContain('class="fc-pic"');
    expect(favorite).toContain('alt="Frieren"');
    expect(favorite).toContain('alt="Fern"');
    expect(favorite).toContain('class="fc-tag">Fern');
    expect(favorite).toContain('aria-label="Current favorite"');
    expect(renderCard({ ...selected, starredTagIds: ["art"] }, fandom).match(/<img/g)?.length).toBe(2);
    expect(renderCard({ ...selected, starredTagIds: ["removed-tag"] }, fandom).match(/<img/g)?.length).toBe(2);
    expect(favorite).not.toContain('class="fc-av"');
  });

  test("artwork the person chose for a tag leads the picture window, starred or not", () => {
    const chosen = "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chosen.png";
    const tags: Catalog["tags"] = ["Frieren", "Fern"].map(name => ({ id: name, name, category: "character" as const, parents: [], aliases: [] }));
    const artwork = new Map([["Fern", { title: "File:Chosen.png", picture: { url: chosen, sourceUrl: "https://commons.wikimedia.org/wiki/File:Chosen.png", credit: "An artist", license: "https://creativecommons.org/licenses/by-sa/4.0/" } }]]);
    for (const starredTagIds of [[], ["Frieren"]]) {
      const markup = renderCard({ ...base, tagIds: ["Frieren", "Fern"], starredTagIds, artwork }, { ...fullCatalog, tags });
      const sources = [...markup.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map(([, source]) => source);
      expect(sources).toHaveLength(2);
      expect(sources[0]).toBe(chosen);
    }
  });

  test("per-bio Commons artwork overrides the catalog without changing other bios or personal uploads", () => {
    const picture = (file: string, credit: string) => ({ url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${file}.png`, sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}.png`, credit, license: "https://creativecommons.org/licenses/by-sa/4.0/" });
    const tag = { id: "source:wikidata:Q42", name: "A fandom", category: "fandom" as const, parents: [], aliases: [], picture: picture("Default", "Catalog artist") };
    const imported: Catalog = { ...fullCatalog, tags: [tag] };
    const draft = { ...base, tagIds: [tag.id], starredTagIds: [tag.id],
      artwork: new Map([[tag.id, { title: "File:Chosen.png", picture: picture("Chosen", "Chosen artist & friend") }]]),
      pictures: [{ tag: tag.id, url: image, credit: "My own drawing" }], boundaries: ["No spoilers"],
      contacts: { discord: "private-contact" }, name: "Private planning",
    };
    const markup = renderCard(draft, imported);
    expect(markup).toContain("/Chosen.png");
    expect(markup).not.toContain("/Default.png");
    expect(markup).toContain("Chosen artist &amp; friend");
    expect(markup).toContain('rel="noopener noreferrer">License</a>');
    expect(markup).toContain(`src="${image}"`);
    expect(markup).toContain("My own drawing");
    expect(markup).toContain("No spoilers");
    expect(markup).not.toContain("private-contact");
    expect(markup).not.toContain("Private planning");
    expect(renderCard({ ...base, tagIds: [tag.id], starredTagIds: [] }, imported)).toContain("/Default.png");
    expect(tag.picture.credit).toBe("Catalog artist");
  });

  test("Commons credit lines cover only artwork actually included by each layout", () => {
    const tags: Catalog["tags"] = Array.from({ length: 6 }, (_, index) => ({
      id: `source:wikidata:Q${index + 1}`, name: `Work ${index}`, category: "fandom", parents: [], aliases: [],
      picture: { url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/Work${index}.png`, sourceUrl: `https://commons.wikimedia.org/wiki/File:Work${index}.png`, credit: `Artist ${index}` },
    }));
    for (const [layout, limit] of [["poster", 4], ["columns", 3], ["minimal", 5], ["snapshot", 4]] as const) {
      const result = renderCardPictures(tags, "Ocean", layout);
      expect([result.window, ...(result.collagePrints ?? [])].join("").match(/<img/g)?.length).toBe(limit);
      expect(result.credit).toContain(`Artist ${limit - 1}`);
      expect(result.credit).not.toContain(`Artist ${limit}`);
    }
  });

  // Inspect the rendered structure shared by the saved card, editor preview and PNG export.
  function elementsIn(markup: string, selector: string, attribute?: string): string[] {
    const matches: string[] = [];
    new HTMLRewriter().on(selector, {
      element(el) { matches.push(attribute ? el.getAttribute(attribute) ?? "" : el.tagName); },
    }).transform(markup);
    return matches;
  }

  test("Snapshot puts the first linked picture beside the identity and every extra beside the favorites", () => {
    const names = ["Frieren", "Fern", "Stark", "Himmel", "Heiter"];
    const tags: Catalog["tags"] = names.map(name => ({ id: name, name, category: "character", parents: [], aliases: [] }));
    const look = { ...base.look, layout: "snapshot" };
    for (const count of [0, 1, 2, 5]) {
      for (const boundaries of [[], ["No spoilers"]]) {
        const card = renderCard({ ...base, look, handle: "maya", note: "My bio", tagIds: names.slice(0, count), boundaries }, { ...fullCatalog, tags });
        const shown = names.slice(0, Math.min(count, 4));
        expect(elementsIn(card, ".fc-paper > .fc-head")).toHaveLength(1);
        expect(elementsIn(card, ".fc-paper > .fc-snap")).toHaveLength(1);
        expect(elementsIn(card, ".fc-paper > .fc-snap img", "alt")).toEqual(shown.slice(0, 1));
        if (!count) expect(elementsIn(card, ".fc-paper > .fc-snap .fc-art")).toHaveLength(1);
        expect(elementsIn(card, ".fc-attrs > .fc-collage-pair > .fc-collage-photos > .fc-collage-print img", "alt")).toEqual(shown.slice(1));
        expect(elementsIn(card, ".fc-collage-photos")).toHaveLength(count > 1 ? 1 : 0);
        if (count > 1) expect(elementsIn(card, ".fc-attrs > .fc-collage-pair > .fc-favorites-sheet")).toHaveLength(1);
        expect(elementsIn(card, ".fc-attrs > .fc-boundaries")).toHaveLength(boundaries.length);
        expect(elementsIn(card, ".fc-head img, .fc-row img, .fc-favorites-sheet img")).toHaveLength(0);
        expect(elementsIn(card, "img")).toHaveLength(shown.length);
        expect(card).toMatch(/<div class="fc-byline"><span class="fc-handle">@maya<\/span><\/div>\s*<p class="fc-note">My bio<\/p><\/div>/u);
      }
    }
  });

  test("Snapshot promotes the first upload when linked art is absent and keeps each caption with its picture", () => {
    const names = ["Sketch swaps", "Cosplay", "Journaling"];
    const tags: Catalog["tags"] = [
      { id: "frieren", name: "Frieren", category: "character", parents: [], aliases: [] },
      ...names.map(name => ({ id: name, name, category: "interest" as const, parents: [], aliases: [] })),
    ];
    const uploads = names.slice(0, 2).map(tag => ({ tag, url: image, credit: tag + " by Maya" }));
    for (const linked of [false, true]) {
      for (const count of [1, 2]) {
        const pictures = uploads.slice(0, count);
        const selected = linked ? ["frieren", ...names] : names;
        const card = renderCard({ ...base, look: { ...base.look, layout: "snapshot" },
          tagIds: selected, starredTagIds: selected, boundaries: ["No spoilers"], pictures,
        }, { ...fullCatalog, tags });
        const descriptions = pictures.map(({ tag }) => "Picture shared for " + tag);
        const lead = ".fc-paper > .fc-snap";
        const rail = ".fc-attrs > .fc-collage-pair > .fc-collage-photos";
        expect(elementsIn(card, lead + " img", "alt")).toEqual([linked ? "Frieren" : descriptions[0]!]);
        expect(elementsIn(card, rail + " > .fc-personal-picture img", "alt")).toEqual(descriptions.slice(linked ? 0 : 1));
        expect(elementsIn(card, rail)).toHaveLength(linked || count > 1 ? 1 : 0);
        const captions: string[] = [];
        new HTMLRewriter()
          .on(lead + " .fc-personal-picture > figcaption", { text(node) { if (node.text) captions.push("lead: " + node.text); } })
          .on(rail + " > .fc-personal-picture > figcaption", { text(node) { if (node.text) captions.push("rail: " + node.text); } })
          .transform(card);
        expect(captions).toEqual(pictures.map(({ credit }, i) => ((linked || i > 0) ? "rail: " : "lead: ") + credit));
        expect(elementsIn(card, "img")).toHaveLength(count + Number(linked));
        expect(card).toContain('Sketch swaps</span>, <span class="fc-tag starred">');
        expect(card).toContain('Cosplay</span>, <span class="fc-tag starred">');
      }
    }
  });

  test("Snapshot keeps all selected groups on one sheet and places boundaries below it", () => {
    const cases = [
      { tagIds: ["fandom", "not-selected", "pair", "art"], groups: ["fandom", "character", "pairing", "interest"] },
      { tagIds: ["art"], groups: ["interest"] },
      { tagIds: [], groups: [] },
    ];
    for (const { tagIds, groups } of cases) {
      const card = renderCard({ ...base, tagIds, boundaries: ["No spoilers"], look: { ...base.look, layout: "snapshot" } }, fullCatalog);
      expect(elementsIn(card, ".fc-favorites-sheet")).toHaveLength(groups.length ? 1 : 0);
      expect(elementsIn(card, ".fc-favorites-sheet > .fc-row", "data-group")).toEqual(groups);
      expect(elementsIn(card, ".fc-attrs .fc-empty")).toHaveLength(groups.length ? 0 : 1);
      expect(elementsIn(card, ".fc-attrs > .fc-boundaries")).toHaveLength(1);
      expect(card.indexOf(groups.length ? 'class="fc-favorites-sheet"' : 'class="fc-empty"')).toBeLessThan(card.indexOf("fc-row fc-boundaries"));
    }
  });

  test("Snapshot groups ten or more visible works and characters for the adaptive layout", () => {
    const portraits = ["Frieren", "Fern", "Stark"];
    const fandoms = Array.from({ length: 10 }, (_, i) => `Work ${i}`);
    const characters = [...portraits, ...Array.from({ length: 7 }, (_, i) => `Character ${i}`)];
    const tags: Catalog["tags"] = [
      ...fandoms.map(name => ({ id: name, name, category: "fandom" as const, parents: [], aliases: [] })),
      ...characters.map(name => ({ id: name, name, category: "character" as const, parents: [], aliases: [] })),
      ...catalog.tags.filter(tag => tag.category === "interest" || tag.category === "pairing"),
    ];
    const render = (tagIds: string[], starredTagIds = portraits, layout = "snapshot") =>
      renderCard({ ...base, look: { ...base.look, layout }, tagIds, starredTagIds }, { ...fullCatalog, tags });
    const nine = [...fandoms.slice(0, 6), ...portraits];
    const ten = [...nine, fandoms[6]!];
    const extras = ["pair", "art"];
    const sheet = ".fc-favorites-sheet[data-long-favorites]";

    // Other categories, stale selections, and repeated IDs do not count toward ten.
    const short = render([...nine, ...extras, "removed", nine[0]!]);
    expect(elementsIn(short, sheet + ", .fc-other-favorites")).toHaveLength(0);
    expect(elementsIn(short, ".fc-favorites-sheet > .fc-row", "data-group")).toEqual(["fandom", "character", "pairing", "interest"]);
    for (const singleGroup of [fandoms, characters]) {
      expect(elementsIn(render([...singleGroup, ...extras]), sheet + ", .fc-other-favorites")).toHaveLength(0);
    }
    expect(elementsIn(render(ten, portraits, "columns"), "[data-long-favorites], .fc-other-favorites")).toHaveLength(0);

    // The same markup supports changes in available photos as images load or fail.
    for (const count of [1, 2, 3]) {
      const card = render([...ten, ...extras], portraits.slice(0, count));
      expect(elementsIn(card, sheet)).toHaveLength(1);
      expect(elementsIn(card, sheet + " > *", "class")).toEqual(["fc-row", "fc-other-favorites"]);
      expect(elementsIn(card, sheet + " > .fc-row", "data-group")).toEqual(["fandom"]);
      expect(elementsIn(card, sheet + " > .fc-other-favorites > .fc-row", "data-group")).toEqual(["character", "pairing", "interest"]);
      expect(elementsIn(card, ".fc-paper > .fc-snap img", "alt")).toEqual(["Frieren"]);
      // Stars no longer narrow the photos: every portrait shows, whichever are starred.
      expect(elementsIn(card, ".fc-collage-photos > figure img", "alt")).toEqual(portraits.slice(1));
    }
    const longer = render([...ten, characters[3]!]);
    expect(elementsIn(longer, sheet + " > .fc-other-favorites > .fc-row", "data-group")).toEqual(["character"]);
  });

  test("Side by Side stacks every selected portrait at ten visible tags, including on older bios", () => {
    const portraits = ["Frieren", "Fern", "Stark", "Himmel"];
    const tags: Catalog["tags"] = [
      ...portraits.map(name => ({ id: name, name, category: "character" as const, parents: [], aliases: [] })),
      ...Array.from({ length: 6 }, (_, i) => ({ id: `i${i}`, name: `Interest ${i}`, category: "interest" as const, parents: [], aliases: [] })),
    ];
    const ids = tags.map(tag => tag.id);
    for (const layout of ["columns", "Two columns"]) {
      const card = { ...base, look: { ...base.look, layout }, starredTagIds: portraits };
      const render = (tagIds: string[]) => renderCard({ ...card, tagIds }, { ...fullCatalog, tags });
      const short = render([...ids.slice(0, 9), ids[0]!, "removed"]);
      expect(short).not.toContain("fc-side-stack");
      expect(short.match(/<img /g)).toHaveLength(3);
      const dense = render(ids);
      expect(dense).toContain("fc-side-stack");
      expect(dense.match(/<figure class="fc-mini">/g)).toHaveLength(4);
      expect(dense).toContain('alt="Himmel"');
    }
  });

  test("Con Badge places the lead portrait above the name and extra artwork below the bio", () => {
    const tags: Catalog["tags"] = ["Fern", "Stark", "Himmel", "Heiter", "Eisen"].map(name => ({
      id: name, name, category: "character", parents: [], aliases: [],
    }));
    for (let count = 0; count <= tags.length; count++) {
      const tagIds = tags.slice(0, count).map(tag => tag.id);
      const markup = renderCard({ ...base, tagIds, look: { ...base.look, layout: "badge" } }, { ...fullCatalog, tags });
      const [portrait, bio] = markup.split("data-card-identity");
      const [body, strip] = bio!.split('<div class="fc-badge-strip">');
      expect(portrait!.match(/<img /g) ?? []).toHaveLength(Math.min(count, 1));
      if (count) expect(portrait).toContain('alt="Fern"');
      expect(body).toContain('class="fc-attrs"');
      if (count < 2) expect(strip).toBeUndefined();
      else {
        expect([...strip!.matchAll(/alt="([^"]+)"/g)].map(match => match[1])).toEqual(tagIds.slice(1, 4));
      }
    }
  });

  test("limits personal art, keeps it on unstarred tags, and hides it for removed tags", () => {
    const tags: Catalog["tags"] = Array.from({ length: 7 }, (_, i) => ({ id: `art-${i}`, name: `Sketch ${i}`, category: "interest", parents: [], aliases: [] }));
    const pictures = tags.map(tag => ({ tag: tag.id, url: image, credit: tag.name }));
    const markup = renderCard({ ...base, tagIds: tags.map(tag => tag.id), starredTagIds: tags.map(tag => tag.id), pictures }, { ...fullCatalog, tags });
    expect(markup.match(/data-personal-picture/g)?.length).toBe(maxBioPictures);
    const unstarred = renderCard({ ...base, starredTagIds: [], pictures: [{ tag: "art", url: image, credit: "Unstarred art credit" }] }, fullCatalog);
    expect(unstarred).toContain("data-personal-picture");
    expect(unstarred).toContain("Unstarred art credit");
    const removed = renderCard({ ...base, tagIds: [], pictures: [{ tag: "art", url: image, credit: "Removed tag credit" }] }, fullCatalog);
    expect(removed).not.toContain("Removed tag credit");
  });

  test("Quiet Notes resumes its ruled tag list after a personal picture and credit", () => {
    const tags: Catalog["tags"] = ["Sketch swaps", "Cosplay"].map(name => ({ id: name, name, category: "interest", parents: [], aliases: [] }));
    for (const layout of ["minimal", "Spotlight"]) {
      const markup = renderCard({
        ...base, look: { ...base.look, layout }, tagIds: tags.map(tag => tag.id), starredTagIds: ["Sketch swaps"],
        pictures: [{ tag: "Sketch swaps", url: image, credit: "My sketch" }],
      }, { ...fullCatalog, tags });
      expect(markup).toContain('</div><figure class="fc-personal-picture"');
      expect(markup).toContain('My sketch</figcaption></figure><div class="fc-chips"><span class="fc-baseline" aria-hidden="true"></span><span class="fc-tag">Cosplay</span>');
    }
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
