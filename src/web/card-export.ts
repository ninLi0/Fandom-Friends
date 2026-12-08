import { promoteCollageUpload, removeCollagePrint } from "./card-pictures.ts";
import { t } from "./i18n.ts";
import { toBlob } from "html-to-image";
import { cardAsText, cardExportFilename } from "./card-export-text.ts";
import { button, fill, h } from "./dom.ts";
import type { Catalog, Draft } from "./mvp-types.ts";

class LinkedPictureUnavailable extends Error {}

/** Rendering itself is not cancellable in html-to-image; stop waiting and clean up on timeout or leave. */
function untilAborted<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const abort = () => { signal.removeEventListener("abort", abort); reject(signal.reason); };
    signal.addEventListener("abort", abort, { once: true });
    task.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
    if (signal.aborted) abort();
  });
}

const fontName = (value: string) => value.trim().replace(/^['"]|['"]$/g, "").toLowerCase();

/** The CSS font-loading API and CSSOM serialize the same face descriptors; omitted values use CSS defaults. */
function faceKey(family: string, weight: string, style: string, unicodeRange: string): string {
  return [fontName(family), weight === "normal" ? "400" : weight || "400", style || "normal",
    (unicodeRange || "U+0-10FFFF").replace(/\s+/gu, "").toLowerCase()].join("|");
}

/** Ask the browser which already-loaded faces match this card's text, style, weight and Unicode subsets. */
async function renderedFontFaces(card: HTMLElement): Promise<Set<string>> {
  const fonts = card.ownerDocument.fonts;
  const loadedFamilies = new Set([...fonts].filter(face => face.status === "loaded").map(face => fontName(face.family)));
  const runs = new Map<string, Set<string>>();
  const walker = card.ownerDocument.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent?.trim();
    const parent = walker.currentNode.parentElement;
    if (!text || !parent) continue;
    const style = getComputedStyle(parent);
    for (const family of style.fontFamily.split(",").map(fontName)) {
      if (!loadedFamilies.has(family)) continue;
      const font = `${style.fontStyle} ${style.fontWeight} 16px ${JSON.stringify(family)}`;
      const characters = runs.get(font) ?? new Set<string>();
      for (const character of text) characters.add(character);
      runs.set(font, characters);
    }
  }
  const needed = new Set<string>();
  for (const [font, characters] of runs) {
    // An unused fallback or a face that failed to load must not start a new download during export.
    const loadedText = [...characters].filter(character => fonts.check(font, character)).join("");
    if (loadedText) {
      for (const face of await fonts.load(font, loadedText)) {
        needed.add(faceKey(face.family, face.weight, face.style, face.unicodeRange));
      }
    }
  }
  return needed;
}

/** Embed only matching downloaded faces. A preview using local fonts can export without contacting Google Fonts. */
async function embedCardFonts(card: HTMLElement, signal: AbortSignal): Promise<string> {
  const faces: { rule: CSSFontFaceRule; base: string }[] = [];
  const request: RequestInit = { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal };
  try {
    const needed = await renderedFontFaces(card);
    if (!needed.size) return "";
    const collect = (rules: CSSRuleList, base: string) => {
      for (const rule of rules) {
        if (rule instanceof CSSFontFaceRule) {
          const key = faceKey(rule.style.fontFamily, rule.style.fontWeight, rule.style.fontStyle, rule.style.getPropertyValue("unicode-range"));
          if (needed.delete(key)) faces.push({ rule, base });
        } else if ("cssRules" in rule) collect((rule as CSSGroupingRule).cssRules, base);
      }
    };
    const external: string[] = [];
    for (const sheet of card.ownerDocument.styleSheets) {
      try { collect(sheet.cssRules, sheet.href ?? card.ownerDocument.baseURI); }
      catch { if (sheet.href) external.push(sheet.href); }
    }
    for (const url of external) {
      if (!needed.size) break;
      const response = await fetch(url, request);
      if (!response.ok) throw new Error("Font stylesheet unavailable");
      const parsed = new CSSStyleSheet();
      parsed.replaceSync(await response.text());
      collect(parsed.cssRules, url);
    }
    const resources = new Map<string, Promise<string>>();
    function fontData(url: string): Promise<string> {
      if (url.startsWith("data:")) return Promise.resolve(url);
      let pending = resources.get(url);
      if (!pending) {
        pending = (async () => {
          const response = await fetch(url, request);
          if (!response.ok) throw new Error("Font unavailable");
          const blob = await response.blob();
          if (!blob.size) throw new Error("Font unavailable");
          return untilAborted(new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          }), signal);
        })();
        resources.set(url, pending);
      }
      return pending;
    }
    const embedded = await Promise.all(faces.map(async ({ rule, base }) => {
      const css = rule.cssText;
      const urls = [...css.matchAll(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)/g)];
      const replacements = new Map(await Promise.all(urls.map(async match => {
        const url = new URL(match[1] ?? match[2] ?? match[3]!, base).href;
        return [match[0], `url("${await fontData(url)}")`] as const;
      })));
      return css.replace(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)/g, match => replacements.get(match)!);
    }));
    signal.throwIfAborted();
    return embedded.join("\n");
  } catch {
    signal.throwIfAborted();
    throw new Error("The card’s fonts couldn’t be included. Check your connection and try again, or use Copy bio text.");
  }
}

/** Read and embed images ourselves so an unavailable image cannot silently disappear from a download. */
async function embedPictures(card: HTMLElement, signal: AbortSignal) {
  const resources = new Map<string, Promise<string>>();
  async function pictureData(url: string, mode: RequestMode, signal: AbortSignal): Promise<string> {
    const response = await fetch(url, { mode, credentials: "omit", referrerPolicy: "no-referrer", signal });
    if (!response.ok) throw new Error("Picture unavailable");
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) throw new Error("Picture unavailable");
    return untilAborted(new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    }), signal);
  }
  async function resource(url: string): Promise<string> {
    if (url.startsWith("data:image/")) return url;
    const directSignal = AbortSignal.any([signal, AbortSignal.timeout(5_000)]);
    try {
      const data = await pictureData(url, "cors", directSignal);
      const picture = new Image();
      picture.src = data;
      await untilAborted(picture.decode(), directSignal);
      return data;
    } catch {
      // A host can allow its picture to appear in an <img> while blocking JavaScript from reading it.
      signal.throwIfAborted();
      return pictureData(`/card-export/picture?${new URLSearchParams({ url })}`, "same-origin", signal);
    }
  }
  await Promise.all([...card.querySelectorAll("img")].map(async image => {
    const url = image.src;
    if (!resources.has(url)) resources.set(url, resource(url));
    image.loading = "eager";
    image.removeAttribute("srcset");
    try {
      image.src = await resources.get(url)!;
      await untilAborted(image.decode(), signal);
    } catch {
      signal.throwIfAborted();
      if (!url.startsWith("data:image/")) throw new LinkedPictureUnavailable("A linked picture couldn’t be included. Download without linked pictures, or use Copy bio text. Your uploaded art will still be included.");
      throw new Error("Your uploaded picture couldn’t be included. Try again, or use Copy bio text.");
    }
  }));
}

/** html-to-image deep-clones SVG roots without copying descendant CSS; freeze their resolved paint first. */
function inlineSvgPaint(card: HTMLElement) {
  const properties = [
    "color", "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity",
    "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset",
    "opacity", "paint-order", "vector-effect", "stop-color", "stop-opacity",
  ];
  for (const node of card.querySelectorAll<SVGElement>("svg, svg *")) {
    const computed = getComputedStyle(node);
    for (const property of properties) {
      const value = computed.getPropertyValue(property);
      if (value) node.style.setProperty(property, value);
    }
  }
}

/** Capture a frozen copy of only the bio card, at the same width and twice the pixel density. */
async function cardPng(source: HTMLElement, signal: AbortSignal, omitLinked = false): Promise<Blob> {
  const card = source.cloneNode(true) as HTMLElement;
  card.lang = source.closest("[lang]")?.getAttribute("lang") ?? source.ownerDocument.documentElement.lang;
  // This export is offered only in the owner's preview. Exclude private matched-card additions defensively.
  card.querySelectorAll("[data-card-export-private], .match-handoff, .match-new-badge, .bio-page-link").forEach(node => node.remove());
  if (omitLinked) {
    // After removing linked art, the first available upload can take the collage's lead slot.
    card.querySelectorAll(".fc-collage-print").forEach(removeCollagePrint);
    card.querySelectorAll(".fc-panes, .fc-minis, .fc-badge-strip, .fc-stamps, .fc-avs, .fc-credit").forEach(node => node.remove());
    card.querySelectorAll(".fc-win").forEach(node => { node.classList.remove("has-pics"); node.removeAttribute("data-n"); });
    promoteCollageUpload(card);
    card.querySelectorAll(".fc-tag").forEach(node => node.classList.remove("has-pic"));
  }
  const width = source.getBoundingClientRect().width;
  if (!width) throw new Error("The preview isn’t ready. Try again in a moment.");
  const holder = h("div", { ariaHidden: "true", inert: true });
  Object.assign(holder.style, { position: "fixed", left: "-10000px", top: "0", width: `${width}px`, pointerEvents: "none" });
  card.style.boxSizing = "border-box";
  card.style.width = `${width}px`;
  holder.append(card);
  try {
    // Fetch before mounting so the app's broken-image handler cannot remove a failed export image.
    await embedPictures(card, signal);
    signal.throwIfAborted();
    document.body.append(holder);
    await untilAborted(document.fonts.ready, signal);
    const fontEmbedCSS = await embedCardFonts(card, signal);
    inlineSvgPaint(card);
    // CSSOM can serialize a 207.53125px flex row as 207.531px. Re-parsing that width in the SVG
    // can wrap its last chip onto a new, clipped line. Round the minimum outward on the export copy.
    for (const row of card.querySelectorAll<HTMLElement>(".fc-chips")) {
      if (getComputedStyle(row).display === "flex") {
        row.style.minWidth = `${Math.ceil(row.getBoundingClientRect().width * 100) / 100}px`;
      }
    }
    // html-to-image rounds font sizes down when copying computed styles. Preserve their exact sizes
    // on the clone so wrapped lines occupy the same space in the PNG as they do in the preview.
    for (const node of [card, ...card.querySelectorAll<HTMLElement | SVGElement>("*")]) {
      node.style.fontSize = getComputedStyle(node).fontSize;
    }
    const includeStyleProperties = Array.from(getComputedStyle(document.documentElement))
      .filter(property => property !== "font-size");
    const result = await untilAborted(toBlob(card, {
      width, canvasWidth: Math.ceil(width), pixelRatio: 2, fontEmbedCSS, includeStyleProperties, includeQueryParams: true,
      fetchRequestInit: { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal },
    }), signal);
    signal.throwIfAborted();
    if (!result) throw new Error("The PNG couldn’t be created. Try Copy bio text.");
    return result;
  } finally { holder.remove(); }
}

/** Kept mounted across editor renders so progress and the copy fallback survive ordinary editing. */
export function createCardExport(read: () => { draft: Draft; catalog: Catalog; preview: HTMLElement | null }) {
  const lifetime = new AbortController();
  const downloads = new Set<string>();
  const status = h("p", { className: "help-text card-export-status", role: "status" });
  let statusKey = "";
  function announce(key: string) {
    statusKey = key;
    status.textContent = t(key);
  }
  let copyTimer: number | undefined;
  const manual = h("textarea", { className: "textarea", readOnly: true, rows: 7, hidden: true });
  const copy = button("", async () => {
    const { draft, catalog } = read();
    const text = cardAsText(draft, catalog);
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(text);
      if (lifetime.signal.aborted) return;
      const confirmation = "Bio text copied. Paste it wherever you’d like to share.";
      announce(confirmation);
      window.clearTimeout(copyTimer);
      // A newer download or clipboard message may already occupy the shared status region.
      copyTimer = window.setTimeout(() => {
        if (statusKey === confirmation) announce("");
      }, 3_500);
    } catch {
      if (lifetime.signal.aborted) return;
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
      announce("Copy wasn’t available. Your bio text is selected below so you can copy it manually.");
    }
  }, { className: "button secondary" });
  const png = button("", () => download(false), { className: "button primary" });
  const pngLabel = h("span");
  const actionIcon = (paths: string) => h("span", {
    className: "card-export-icon", ariaHidden: "true",
    innerHTML: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" focusable="false">${paths}</svg>`,
  });
  png.append(actionIcon('<path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/>'), pngLabel);
  const copyLabel = h("span");
  copy.append(actionIcon('<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/>'), copyLabel);
  const withoutLinked = button("", () => download(true), { className: "button secondary card-export-fallback", hidden: true });
  async function download(omitLinked: boolean) {
    const { draft, preview } = read();
    if (!preview) { announce("The preview isn’t ready yet."); return; }
    const filename = cardExportFilename(draft.displayName);
    announce("Preparing your PNG…");
    pngLabel.textContent = t("Preparing image…");
    png.disabled = true;
    withoutLinked.disabled = true;
    try {
      const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(20_000)]);
      const blob = await cardPng(preview, signal, omitLinked);
      if (lifetime.signal.aborted) return;
      if (!omitLinked) withoutLinked.hidden = true;
      const url = URL.createObjectURL(blob);
      downloads.add(url);
      const link = h("a", { href: url, download: filename });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => { URL.revokeObjectURL(url); downloads.delete(url); }, 60_000);
      announce(omitLinked
        ? "PNG download started with your uploaded art and text. Linked pictures were left out."
        : "PNG download started. It includes the current preview, including unsaved edits.");
    } catch (error) {
      if (error instanceof LinkedPictureUnavailable) withoutLinked.hidden = false;
      if (!lifetime.signal.aborted) announce(error instanceof Error && error.name !== "TimeoutError"
        ? error.message : "The PNG took too long. Try again, or use Copy bio text.");
    } finally { pngLabel.textContent = t("Download image"); png.disabled = false; withoutLinked.disabled = false; }
  }
  const actions = h("div", { className: "card-export-actions" });
  fill(actions, png, copy);
  const help = h("p", { className: "help-text card-export-help" });
  const element = h("section", { className: "card-export" }, actions, help, status, withoutLinked, manual);
  function refreshLanguage() {
    element.ariaLabel = t("Export your bio");
    help.textContent = t("Includes unsaved edits. Contact details stay private.");
    manual.ariaLabel = t("Bio text to copy");
    if (!manual.hidden) {
      const { draft, catalog } = read();
      manual.value = cardAsText(draft, catalog);
    }
    png.title = t("Download your bio as a PNG image");
    pngLabel.textContent = t(png.disabled ? "Preparing image…" : "Download image");
    copyLabel.textContent = t("Copy bio text");
    withoutLinked.textContent = t("Download without linked pictures");
    announce(statusKey);
  }
  refreshLanguage();
  return { element, refreshLanguage, dispose() {
    lifetime.abort();
    window.clearTimeout(copyTimer);
    for (const url of downloads) URL.revokeObjectURL(url);
    downloads.clear();
    element.remove();
  } };
}
