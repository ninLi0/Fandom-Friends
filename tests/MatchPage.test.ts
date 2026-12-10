/** What Match shows around a match: the jump link's label, the contact links with their logos, the Discord copy row, and the Chinese copy. */
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { getLanguage, setLanguage } from "../src/web/i18n.ts";
import { drawMatchContacts } from "../src/web/match-contacts.ts";
import { matchListLabels } from "../src/web/match-presentation.ts";
import { zhShell } from "../src/web/zh-shell.ts";
import { zhUi } from "../src/web/zh-ui.ts";

/** Just enough of the DOM for the helpers in dom.ts: elements, text, click listeners, focus and selection. */
class FakeText {
  parent?: FakeElement;
  constructor(readonly textContent: string) {}
}

class FakeElement {
  parent?: FakeElement;
  children: (FakeElement | FakeText)[] = [];
  className = "";
  hidden = false;
  namespaceURI = "http://www.w3.org/1999/xhtml";
  attributes: Record<string, string> = {};
  private listeners: ((event: unknown) => unknown)[] = [];
  constructor(readonly tagName: string) {}
  append(...nodes: (FakeElement | FakeText | string)[]) {
    for (const node of nodes) {
      const child = typeof node === "string" ? new FakeText(node) : node;
      child.parent = this;
      this.children.push(child);
    }
  }
  get textContent(): string { return this.children.map(child => child.textContent).join(""); }
  set textContent(text: string) { this.children = text ? [new FakeText(text)] : []; }
  get isConnected(): boolean { return this === body || Boolean(this.parent?.isConnected); }
  addEventListener(type: string, listener: (event: unknown) => unknown) { if (type === "click") this.listeners.push(listener); }
  async click() { await Promise.all(this.listeners.map(listener => listener({}))); }
  setAttribute(name: string, value: string) { this.attributes[name] = value; }
  focus() { focused = this; }
  select() { selected = this; }
  /** Every element under this one, depth first. */
  descendants(): FakeElement[] {
    return this.children.flatMap(child => child instanceof FakeElement ? [child, ...child.descendants()] : []);
  }
  ancestors(): FakeElement[] { return this.parent ? [this.parent, ...this.parent.ancestors()] : []; }
}

const body = new FakeElement("BODY");
let focused: FakeElement | undefined;
let selected: FakeElement | undefined;
const fakeDocument = {
  body, documentElement: new FakeElement("HTML"),
  createElement: (tag: string) => new FakeElement(tag.toUpperCase()),
  createElementNS: (namespace: string, tag: string) => Object.assign(new FakeElement(tag), { namespaceURI: namespace }),
};

const contacts = { links: [{ label: "Bluesky", url: "https://bsky.app/profile/fern.example" }], discord: "fern_draws" };
const draw = () => drawMatchContacts("fern", contacts) as unknown as FakeElement;
const byClass = (root: FakeElement, name: string) => root.descendants().filter(element => element.className.split(" ").includes(name));
const one = (elements: FakeElement[]) => { expect(elements).toHaveLength(1); return elements[0]!; };
const useClipboard = (writeText: (text: string) => Promise<void>) =>
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

describe("the match list's headings and the jump link at the top of Match", () => {
  test("there is no jump link before the first match", () => {
    expect(matchListLabels({ total: 0, fresh: 0, unseen: false })).toEqual({ newHeading: "New this visit (0)", matchesTitle: "Your matches (0)", jump: undefined });
  });

  test("the link counts every match when none is new this visit", () => {
    expect(matchListLabels({ total: 3, fresh: 0, unseen: false }).jump).toBe("Your matches (3)");
  });

  test("a new match leads the link, and the older ones are counted apart", () => {
    expect(matchListLabels({ total: 3, fresh: 1, unseen: true })).toEqual({ newHeading: "New matches (1)", matchesTitle: "Earlier matches (2)", jump: "New matches (1)" });
    expect(matchListLabels({ total: 2, fresh: 2, unseen: false }).jump).toBe("New this visit (2)");
  });

  test("the link follows the language switch", () => {
    const previous = getLanguage();
    try {
      setLanguage("zh-Hans");
      expect(matchListLabels({ total: 3, fresh: 1, unseen: true }).jump).toBe("新配对（1）");
      expect(matchListLabels({ total: 3, fresh: 0, unseen: false }).jump).toBe("我的配对（3）");
    } finally {
      setLanguage(previous);
    }
  });
});

describe("a matched card's Discord row", () => {
  beforeAll(() => { Object.defineProperty(globalThis, "document", { value: fakeDocument, configurable: true, writable: true }); });
  afterAll(() => { Reflect.deleteProperty(globalThis, "document"); });
  afterEach(() => {
    Reflect.deleteProperty(navigator, "clipboard");
    body.children = [];
    focused = selected = undefined;
  });

  test("shows the username as text beside a Copy Discord username button, while web profiles stay links", () => {
    const section = draw();
    const link = one(section.descendants().filter(element => element.tagName === "A"));
    expect(link.className).toBe("match-contact-link");
    expect((link as unknown as { href: string }).href).toBe(contacts.links[0]!.url);

    const copy = one(section.descendants().filter(element => element.tagName === "BUTTON"));
    expect(copy.textContent).toBe("Copy Discord username");
    expect(copy.className).toBe("match-copy-discord");
    expect((copy as unknown as { ariaLabel: string }).ariaLabel).toBe("Copy Discord username fern_draws");

    const username = one(byClass(section, "match-discord-handle"));
    expect(username.textContent).toBe("fern_draws");
    expect(username.ancestors().some(element => ["A", "BUTTON"].includes(element.tagName))).toBe(false);
    expect(byClass(section, "match-contact-link").some(element => element.textContent.includes("fern_draws"))).toBe(false);
  });

  test("copies the username and keeps the status message", async () => {
    const written: string[] = [];
    useClipboard(async text => { written.push(text); });
    const section = draw();
    body.append(section);
    await one(byClass(section, "match-copy-discord")).click();
    expect(written).toEqual(["fern_draws"]);
    expect(one(byClass(section, "match-copy-status")).textContent).toBe("Username copied. Add them on Discord and say hello.");
  });

  test("selects the username for manual copying when the clipboard refuses", async () => {
    useClipboard(async () => { throw new Error("denied"); });
    const section = draw();
    body.append(section);
    await one(byClass(section, "match-copy-discord")).click();
    const field = one(byClass(section, "match-discord-name"));
    expect(field.hidden).toBe(false);
    expect(focused).toBe(field);
    expect(selected).toBe(field);
    expect(one(byClass(section, "match-copy-status")).textContent).toBe("Copy wasn’t available. The username is selected for manual copying.");
  });

  test("each link shows its site's logo and name, and an unknown site gets a plain link symbol", () => {
    const section = drawMatchContacts("fern", {
      links: [
        { label: "Art account", url: "https://www.instagram.com/fern.example/" },
        { label: "Bluesky", url: "https://bsky.app/profile/fern.example" },
        { label: "My site", url: "https://fern-art.example/" },
      ],
      discord: "",
    }) as unknown as FakeElement;
    const links = section.descendants().filter(element => element.tagName === "A");
    expect(links.map(link => link.textContent)).toEqual(["Art account" + "Instagram ↗", "Bluesky" + "bsky.app ↗", "My site" + "fern-art.example ↗"]);
    const logos = links.map(link => one(link.descendants().filter(element => element.tagName === "svg")));
    for (const logo of logos) {
      expect(logo.namespaceURI).toBe("http://www.w3.org/2000/svg");
      expect(logo.attributes["aria-hidden"]).toBe("true");
    }
    expect(logos.map(logo => logo.attributes.fill)).toEqual(["currentColor", "currentColor", "none"]);
  });

  test("the Discord row shows the Discord logo beside the username, still with no link", () => {
    const section = draw();
    const row = one(byClass(section, "match-discord-row"));
    const logo = one(row.descendants().filter(element => element.tagName === "svg"));
    expect(logo.attributes.fill).toBe("currentColor");
    expect(row.descendants().some(element => element.tagName === "A")).toBe(false);
  });

  test("the button is labeled in Chinese after the language switch", () => {
    const previous = getLanguage();
    try {
      setLanguage("zh-Hans");
      expect(one(byClass(draw(), "match-copy-discord")).textContent).toBe("复制 Discord 用户名");
    } finally {
      setLanguage(previous);
    }
  });
});

test("every English string on Match has a Chinese entry", async () => {
  const chinese = { ...zhShell, ...zhUi };
  for (const file of ["src/web/pages/match.ts", "src/web/match-contacts.ts", "src/web/match-presentation.ts", "src/web/contact-platforms.ts"]) {
    const source = await Bun.file(new URL("../" + file, import.meta.url)).text();
    const strings = [...source.matchAll(/\bt\("((?:[^"\\]|\\.)*)"/gu)].map(([, text]) => JSON.parse(`"${text}"`) as string);
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.filter(text => !Object.hasOwn(chinese, text))).toEqual([]);
  }
  expect(chinese["Only your matches see your contact details."]).toBeDefined();
});
