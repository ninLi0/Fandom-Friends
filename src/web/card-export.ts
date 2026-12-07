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

/** Keep only character subsets that can contribute text to this card. */
function usesUnicodeRange(range: string, characters: ReadonlySet<number>): boolean {
  if (!range) return true;
  const ranges = [...range.matchAll(/U\+([\da-f?]+)(?:-([\da-f]+))?/gi)];
  if (!ranges.length) return true;
  return ranges.some(([, from, to]) => {
    const first = parseInt(from!.replace(/\?/g, "0"), 16);
    const last = parseInt(to ?? from!.replace(/\?/g, "F"), 16);
    return [...characters].some(character => character >= first && character <= last);
  });
}

/**
 * Supply html-to-image's fontEmbedCSS directly. Its cross-origin stylesheet loader embeds every font before
 * filtering, including unused Japanese families; instead select our card's families and subsets first.
 */
async function embedCardFonts(card: HTMLElement, signal: AbortSignal): Promise<string> {
  const families = new Set<string>();
  for (const node of [card, ...card.querySelectorAll("*")]) {
    if (node instanceof HTMLElement) getComputedStyle(node).fontFamily.split(",").forEach(family => families.add(fontName(family)));
  }
  const characters = new Set(Array.from(card.textContent ?? "", character => character.codePointAt(0)!));
  const faces: { rule: CSSFontFaceRule; base: string }[] = [];
  const collect = (rules: CSSRuleList, base: string) => {
    for (const rule of rules) {
      if (rule.type === CSSRule.FONT_FACE_RULE) {
        const face = rule as CSSFontFaceRule;
        if (families.has(fontName(face.style.getPropertyValue("font-family"))) && usesUnicodeRange(face.style.getPropertyValue("unicode-range"), characters)) faces.push({ rule: face, base });
      } else if ("cssRules" in rule) collect((rule as CSSGroupingRule).cssRules, base);
    }
  };
  const request: RequestInit = { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal };
  try {
    await Promise.all([...card.ownerDocument.styleSheets].map(async sheet => {
      let rules: CSSRuleList;
      try { rules = sheet.cssRules; }
      catch {
        if (!sheet.href) return;
        const response = await fetch(sheet.href, request);
        if (!response.ok) throw new Error("Font stylesheet unavailable");
        // Parse a separate sheet; never insert downloaded rules into the live application.
        const parsed = new CSSStyleSheet();
        parsed.replaceSync(await response.text());
        rules = parsed.cssRules;
      }
      collect(rules, sheet.href ?? document.baseURI);
    }));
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
  async function resource(url: string): Promise<string> {
    if (url.startsWith("data:image/")) return url;
    const response = await fetch(url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", signal });
    if (!response.ok) throw new Error("Picture unavailable");
    const blob = await response.blob();
    if (!blob.type.startsWith("image/")) throw new Error("Picture unavailable");
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
  await Promise.all([...card.querySelectorAll("img")].map(async image => {
    const url = image.src;
    if (!resources.has(url)) resources.set(url, resource(url));
    image.loading = "eager";
    image.removeAttribute("srcset");
    try {
      image.src = await resources.get(url)!;
      await image.decode();
    } catch {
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
  // This export is offered only in the owner's preview. Exclude private matched-card additions defensively.
  card.querySelectorAll("[data-card-export-private], .match-handoff, .match-new-badge, .bio-page-link").forEach(node => node.remove());
  if (omitLinked) {
    // Keep the edition's original foil art and every uploaded image/credit.
    card.querySelectorAll(".fc-panes, .fc-minis, .fc-badge-strip, .fc-stamps, .fc-avs, .fc-credit").forEach(node => node.remove());
    card.querySelectorAll(".fc-win").forEach(node => { node.classList.remove("has-pics"); node.removeAttribute("data-n"); });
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
