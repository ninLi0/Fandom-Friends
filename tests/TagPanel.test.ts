/**
 * The panel on each tag in the editor (src/web/editor-view.ts). Clicking a tag opens a panel below its group with the
 * tag's picture, a "Current favorite" checkbox, and Remove. A picture and a star are separate: user testing found
 * that starring a tag to add a picture was hard to discover.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { editorView, type EditorViewState } from "../src/web/editor-view.ts";
import { setLanguage } from "../src/web/i18n.ts";
import { canChooseTagArtwork, type Draft, type Tag } from "../src/web/mvp-types.ts";
import { zhShell } from "../src/web/zh-shell.ts";
import { zhUi } from "../src/web/zh-ui.ts";

const tag = (id: string, name: string, category: Tag["category"]): Tag => ({ id, name, category, aliases: [], parents: [] });
const catalog: EditorViewState["catalog"] = {
  tags: [tag("frieren", "Frieren", "fandom"), tag("fern", "Fern", "character"), tag("stark", "Stark", "character"), tag("sketch", "Sketch swaps", "interest")],
  templates: [{ id: "poster", name: "Convention poster", layout: "poster", font: "Sans", palette: "Ocean" }], fonts: ["Sans"], palettes: ["Ocean"],
};
const draft = (overrides: Partial<Draft> = {}): Draft => ({
  id: "bio-a", name: "Intro", displayName: "Mika", note: "", tagIds: ["frieren", "fern", "stark", "sketch"], starredTagIds: [], artwork: new Map(),
  boundaries: [], pictures: [], templateId: "poster", font: null, palette: null, ...overrides,
});
const upload = "data:image/png;base64,AAAA";
const chosen = "https://upload.wikimedia.org/wikipedia/commons/a/ab/Chosen.png";
const artwork = new Map([["fern", { title: "File:Chosen.png", picture: { url: chosen, sourceUrl: "https://commons.wikimedia.org/wiki/File:Chosen.png", credit: "An artist", license: "https://creativecommons.org/licenses/by-sa/4.0/" } }]]);

/** The editor's view for a draft, with one tag's panel open or none. */
function view(overrides: Partial<Draft> = {}, openTag: string | null = null) {
  return editorView({
    draft: draft(overrides), catalog, bios: [], publication: null, user: { id: "", username: "mika", handle: null }, dirty: false, section: "content",
    tagSearch: { query: "", examples: [], local: { status: "idle" }, pairings: { status: "idle" }, selectedPairings: [], fandoms: { status: "idle" }, pending: null, requested: false },
    openTag,
  });
}
const tags = (overrides: Partial<Draft> = {}, openTag: string | null = null) => view(overrides, openTag).tags;

/** The open panel's markup. */
function panel(markup: string): string {
  const start = markup.indexOf('<div class="tag-panel ');
  expect(start).toBeGreaterThanOrEqual(0);
  return markup.slice(start, markup.indexOf('<div class="tag-group">', start) >>> 0);
}
/** One tag's chip. */
function chip(markup: string, id: string): string {
  const name = markup.indexOf(`data-action="open-tag" data-id="${id}"`);
  expect(name).toBeGreaterThanOrEqual(0);
  const start = markup.lastIndexOf('<span class="tag-chip ', name);
  const end = markup.indexOf("</button>", markup.indexOf('class="tag-remove"', name)) + "</button>".length;
  return markup.slice(start, end);
}
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const actions = (markup: string) => [...markup.matchAll(/data-action="([^"]+)"/g)].map(([, action]) => action);

afterEach(() => setLanguage("en"));

describe("the panel on each tag", () => {
  test("each tag is a button that opens its panel, with Remove beside it and no star button", () => {
    const markup = tags();
    for (const id of ["frieren", "fern", "stark", "sketch"]) {
      expect(actions(chip(markup, id))).toEqual(["open-tag", "remove-tag"]);
      expect(chip(markup, id)).toContain('aria-expanded="false"');
    }
    expect(markup).not.toContain('class="tag-panel ');
    expect(markup).not.toContain("tag-favorite");
  });

  test("an open panel sits below its group, offers the picture, a Current favorite checkbox, Remove and Done", () => {
    const markup = tags({}, "fern");
    expect(chip(markup, "fern")).toContain('aria-expanded="true"');
    expect(chip(markup, "stark")).toContain('aria-expanded="false"');
    const fern = panel(markup);
    // The panel follows the characters' chips, inside their group.
    expect(markup.indexOf('class="tag-panel ')).toBeGreaterThan(markup.indexOf('data-id="stark"'));
    expect(markup.indexOf('class="tag-panel ')).toBeLessThan(markup.indexOf('data-id="sketch"'));
    expect(actions(fern)).toEqual(["choose-tag-picture", "toggle-favorite", "remove-tag", "close-tag"]);
    expect(fern).toMatch(/<input type="checkbox" data-action="toggle-favorite" data-id="fern">/);
    // Fern has the artwork the team chose for it; an interest shows no artwork until its owner adds a picture.
    expect(text(fern)).toBe("Fern Picture: default artwork Choose a picture or upload your own Current favorite Your card highlights it and lists it first. Remove tag Done");
    expect(text(panel(tags({}, "sketch")))).toContain("Picture: none yet");
  });

  test("a starred tag shows its star on the chip and a checked box, and starring never touches its picture", () => {
    const markup = tags({ starredTagIds: ["fern"], pictures: [{ tag: "fern", url: upload, credit: "" }] }, "fern");
    expect(chip(markup, "fern")).toContain('<span class="tag-chip-star" aria-hidden="true">★</span><span class="sr-only">, current favorite</span>');
    expect(panel(markup)).toContain('data-id="fern" checked>');
    expect(text(panel(markup))).toContain("Picture: your own picture");
    // The same picture shows whether or not the tag is starred.
    expect(text(panel(tags({ pictures: [{ tag: "fern", url: upload, credit: "" }] }, "fern")))).toContain("Picture: your own picture");
    expect(chip(tags(), "fern")).not.toContain("tag-chip-star");
  });

  test("a tag's own picture shows on its chip and in its panel, which then offers to change it", () => {
    const uploaded = tags({ pictures: [{ tag: "fern", url: upload, credit: "" }] }, "fern");
    expect(chip(uploaded, "fern")).toContain(`<img class="tag-chip-thumb" src="${upload}" alt="">`);
    expect(panel(uploaded)).toContain(`<img src="${upload}" alt="">`);
    expect(text(panel(uploaded))).toContain("Change picture");
    const picked = tags({ artwork }, "fern");
    expect(chip(picked, "fern")).toContain(`src="${chosen}"`);
    expect(text(panel(picked))).toContain("Picture: a picture you chose Change picture");
    expect(chip(picked, "stark")).not.toContain("tag-chip-thumb");
  });

  test("every fandom and character tag, built in or imported, can search AniList and Commons; others take an upload", () => {
    const builtIn = catalog.tags.filter(({ category }) => category === "fandom" || category === "character");
    const imported = [tag("source:wikidata-character:Q89418968", "Anna", "character"), tag("source:wikidata:Q42", "A work", "fandom")];
    for (const each of [...builtIn, ...imported]) expect(canChooseTagArtwork(each), each.name).toBe(true);
    expect(canChooseTagArtwork(tag("sketch", "Sketch swaps", "interest"))).toBe(false);
    expect(canChooseTagArtwork(tag("source:pairing:a|b", "Fern/Stark", "pairing"))).toBe(false);
  });

  test("the help text explains the panel, without a rule that stars hide pictures", () => {
    const words = text(view().fields);
    expect(words).toContain("Click a tag to choose its picture, upload your own, or mark it as a current favorite.");
    expect(words).not.toMatch(/star a tag|starred tags/i);
  });

  test("the panel is in Chinese after the language switch", () => {
    setLanguage("zh-Hans");
    const fern = text(panel(tags({}, "fern")));
    // The test tag has no Chinese name, so only its own name stays in English.
    expect(fern.replace("Fern", "")).not.toMatch(/[A-Za-z]{3,}/);
    expect(fern).toContain("选择配图或上传自己的图片");
    expect(fern).toContain("特别喜欢");
    expect(fern).toContain("完成");
  });

  test("every new sentence has a Chinese entry", () => {
    const chinese = { ...zhShell, ...zhUi };
    for (const english of ["Click a tag to choose its picture, upload your own, or mark it as a current favorite.",
      "Add a tag, then click it to choose a picture or upload your own.", ", current favorite", "Picture: {status}", "your own picture",
      "a picture you chose", "default artwork", "none yet", "Change picture", "Choose a picture or upload your own", "Current favorite",
      "Your card highlights it and lists it first.", "Remove tag", "Done", "Removing this tag also removes its picture when you save."]) {
      expect(Object.hasOwn(chinese, english), english).toBe(true);
    }
  });
});
