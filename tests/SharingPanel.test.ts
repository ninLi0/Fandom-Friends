/**
 * The editor's sharing panel (src/web/editor-view.ts): one verb, Publish, in two numbered steps, and a link that is
 * offered for copying only once it leads to a public bio.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { editorView, type EditorViewState } from "../src/web/editor-view.ts";
import { getLanguage, setLanguage } from "../src/web/i18n.ts";
import type { Bio, Draft } from "../src/web/mvp-types.ts";

const catalog: EditorViewState["catalog"] = {
  tags: [], templates: [{ id: "poster", name: "Convention poster", layout: "poster", font: "Sans", palette: "Ocean" }], fonts: ["Sans"], palettes: ["Ocean"],
};
const draft = (id: string | null, name: string): Draft => ({
  id, name, displayName: "Mika", note: "", tagIds: [], starredTagIds: [], artwork: new Map(), boundaries: [], pictures: [], templateId: "poster", font: null, palette: null,
});
const saved = (id: string, name: string): Bio => ({ ...draft(id, name), id, look: { template: "poster", layout: "poster", font: "Sans", palette: "Ocean" }, updatedAt: "" });
const bios = [saved("bio-a", "Con weekend"), saved("bio-b", "Sketch swaps <3")];

/** The sharing panel's markup for one situation. */
function panel({ handle = null as string | null, published = null as string | null, listed = false, current = "bio-a" as string | null, dirty = false } = {}): string {
  const { aside } = editorView({
    draft: current ? draft(current, bios.find(({ id }) => id === current)!.name) : draft(null, "My first bio"),
    catalog, bios, publication: published ? { item: published, listed } : null, user: { id: "", username: "mika", handle },
    dirty, section: "content",
    tagSearch: { query: "", examples: [], local: { status: "idle" }, pairings: { status: "idle" }, selectedPairings: [], fandoms: { status: "idle" }, pending: null, requested: false },
  });
  return aside.slice(aside.indexOf('<section class="panel publish-panel">'));
}

/** The visible text of some markup, with tags removed and spaces collapsed. */
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const publishButton = (markup: string) => text(/<button[^>]*data-action="publish"[^>]*>(.*?)<\/button>/.exec(markup)?.[1] ?? "");

const situations = {
  "no handle yet": {},
  "a handle, nothing public": { handle: "mika" },
  "a handle, nothing public, unsaved edits": { handle: "mika", dirty: true },
  "a handle, a new unsaved bio": { handle: "mika", current: null },
  "this bio is public": { handle: "mika", published: "bio-a", listed: true },
  "this bio is public, unsaved edits": { handle: "mika", published: "bio-a", dirty: true },
  "another bio is public": { handle: "mika", published: "bio-b" },
};

afterEach(() => setLanguage("en"));

describe("the sharing panel", () => {
  test("uses Publish for sharing in every situation, never display or claim", () => {
    for (const [situation, options] of Object.entries(situations)) {
      const words = text(panel(options));
      expect(words, situation).not.toMatch(/display|claim/i);
      expect(words, situation).toContain("Share at your own pace");
    }
  });

  test("shows choosing the link and publishing as two numbered steps", () => {
    const steps = (markup: string) => [...markup.matchAll(/<h3 class="publish-step-title">(.*?)<\/h3>/g)].map(([, title]) => text(title!));
    expect(steps(panel())).toEqual(["1 Choose your link", "2 Publish this bio"]);
    expect(steps(panel({ handle: "mika" }))).toEqual(["1 Your link", "2 Publish this bio"]);
  });

  test("before a handle, asks for one and explains that publishing comes after it", () => {
    const markup = panel();
    expect(markup).toContain('<form id="handle-form">');
    expect(markup).toContain('id="public-handle"');
    expect(text(markup)).toContain("Use this handle");
    expect(text(markup)).toContain("Choose your link first. Then publish this bio to make it readable there.");
    expect(markup).not.toContain('data-action="publish"');
    expect(markup).not.toContain('data-action="copy-link"');
    expect(markup).not.toContain('class="public-link"');
  });

  test("before anything is public, shows the address as plain text with no Copy link, and says what a visitor sees", () => {
    const markup = panel({ handle: "mika" });
    expect(markup).toContain('<p class="public-link"><span>/u/mika</span></p>');
    expect(markup).not.toContain('href="/u/mika"');
    expect(markup).not.toContain('data-action="copy-link"');
    expect(text(markup)).toContain("Not public yet. Visitors to this link see no bio until you publish one.");
    expect(text(markup)).toContain("Publishing doesn’t list you in Find friends or Match.");
    expect(markup).not.toContain('id="listing-toggle"');
    expect(markup).not.toContain('data-action="unpublish"');
  });

  test("names the publish button after what it will do", () => {
    expect(publishButton(panel({ handle: "mika" }))).toBe("Publish this bio");
    expect(publishButton(panel({ handle: "mika", dirty: true }))).toBe("Save & publish this bio");
    expect(publishButton(panel({ handle: "mika", current: null }))).toBe("Save & publish this bio");
    expect(publishButton(panel({ handle: "mika", published: "bio-a" }))).toBe("Your bio is public");
    expect(publishButton(panel({ handle: "mika", published: "bio-a", dirty: true }))).toBe("Save public changes");
    expect(publishButton(panel({ handle: "mika", published: "bio-b" }))).toBe("Publish this bio");
  });

  test("once a bio is public, links the address, offers Copy link, and says a visitor can read it now", () => {
    for (const published of ["bio-a", "bio-b"]) {
      const markup = panel({ handle: "mika", published });
      expect(markup).toContain('<a data-nav href="/u/mika">/u/mika</a>');
      expect(markup).toContain('data-action="copy-link"');
      expect(text(markup)).toContain("Anyone with this link can read your public bio now.");
      expect(markup).toContain('data-action="unpublish"');
      expect(text(markup)).not.toContain("Not public yet");
    }
  });

  test("when another bio is public, names it and says publishing this one replaces it", () => {
    const markup = panel({ handle: "mika", published: "bio-b" });
    expect(markup).toContain("Your link currently shows <strong>Sketch swaps &lt;3</strong>. Publishing this bio replaces it.");
    expect(panel({ handle: "mika", published: "bio-a" })).not.toContain("currently shows");
  });

  test("the Open to New Friends switch says what it does, and its help line describes it", () => {
    const markup = panel({ handle: "mika", published: "bio-a", listed: true });
    expect(markup).toMatch(/<input id="listing-toggle" type="checkbox" role="switch" aria-describedby="listing-help" checked>/);
    expect(text(markup)).toContain("Turn this on so other fans can find your public bio in Find friends and Match, and you can match with them. Turning it off stops new matches; existing matches stay.");
    expect(text(panel({ handle: "mika", published: "bio-b" }))).toContain("other fans can find “Sketch swaps &lt;3” in Find friends and Match");
  });

  test("every sentence in the panel has Chinese", () => {
    const previous = getLanguage();
    setLanguage("zh-Hans");
    try {
      for (const [situation, options] of Object.entries(situations)) {
        // Apart from the person's own handle and bio names, no English word is left.
        const words = text(panel(options)).replace(/\/u\/mika|Con weekend|Sketch swaps/g, "");
        expect(words, situation).not.toMatch(/[A-Za-z]{3,}/);
      }
      const listed = text(panel({ handle: "mika", published: "bio-a", listed: true }));
      expect(panel({ handle: "mika", published: "bio-a", listed: true })).toContain('for="listing-toggle">扩列</label>');
      expect(listed).toContain("开启后，其他同好可以在「寻找同好」和「配对」中找到你的公开名片");
      expect(text(panel({ handle: "mika" }))).toContain("尚未公开。在你公开名片之前，访问此链接的人看不到任何名片。");
      expect(text(panel())).toContain("1 选择你的链接");
      expect(panel({ handle: "mika", published: "bio-b" })).toContain("你的链接目前展示的是「<strong>Sketch swaps &lt;3</strong>」。公开这张名片会替换它。");
    } finally {
      setLanguage(previous);
    }
  });
});
