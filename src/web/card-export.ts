import { toBlob } from "html-to-image";
import { cardAsText, cardExportFilename } from "./card-export-text.ts";
import { button, fill, h } from "./dom.ts";
import type { Catalog, Draft } from "./mvp-types.ts";

class LinkedPictureUnavailable extends Error {}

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
      if (!url.startsWith("data:image/")) throw new LinkedPictureUnavailable("A linked picture couldn’t be included. Download without linked pictures, or use Copy as text. Your uploaded art will still be included.");
      throw new Error("Your uploaded picture couldn’t be included. Try again, or use Copy as text.");
    }
  }));
}

/** Capture a frozen copy of only the bio card, at the same width and twice the pixel density. */
async function cardPng(source: HTMLElement, signal: AbortSignal, omitLinked = false): Promise<Blob> {
  const card = source.cloneNode(true) as HTMLElement;
  // This export is offered only in the owner's preview. Exclude private matched-card additions defensively.
  card.querySelectorAll(".match-handoff, .match-new-badge").forEach(node => node.remove());
  if (omitLinked) card.querySelectorAll(".card-pictures, .card-avatars, .card-credit").forEach(node => node.remove());
  const width = Math.ceil(source.getBoundingClientRect().width);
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
    await document.fonts.ready;
    const result = await toBlob(card, { pixelRatio: 2, skipFonts: true, includeQueryParams: true });
    signal.throwIfAborted();
    if (!result) throw new Error("The PNG couldn’t be created. Try Copy as text.");
    return result;
  } finally { holder.remove(); }
}

/** Kept mounted across editor renders so progress and the copy fallback survive ordinary editing. */
export function createCardExport(read: () => { draft: Draft; catalog: Catalog; preview: HTMLElement | null }) {
  const lifetime = new AbortController();
  const downloads = new Set<string>();
  const status = h("p", { className: "help-text", role: "status" });
  const manual = h("textarea", { className: "textarea", readOnly: true, rows: 7, hidden: true, ariaLabel: "Bio text to copy" });
  const copy = button("Copy as text", async () => {
    const { draft, catalog } = read();
    const text = cardAsText(draft, catalog);
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(text);
      if (!lifetime.signal.aborted) status.textContent = "Bio text copied. Paste it wherever you’d like to share.";
    } catch {
      if (lifetime.signal.aborted) return;
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
      status.textContent = "Copy wasn’t available. Your bio text is selected below so you can copy it manually.";
    }
  }, { className: "button secondary" });
  const png = button("Download PNG", () => download(false), { className: "button secondary" });
  const withoutLinked = button("Download PNG without linked pictures", () => download(true), { className: "button secondary", hidden: true });
  async function download(omitLinked: boolean) {
    const { draft, preview } = read();
    if (!preview) { status.textContent = "The preview isn’t ready yet."; return; }
    const filename = cardExportFilename(draft.displayName);
    status.textContent = "Preparing your PNG…";
    png.textContent = "Preparing PNG…";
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
      status.textContent = omitLinked
        ? "PNG download started with your uploaded art and text. Linked pictures were left out."
        : "PNG download started. It includes the current preview, including unsaved edits.";
    } catch (error) {
      if (error instanceof LinkedPictureUnavailable) withoutLinked.hidden = false;
      if (!lifetime.signal.aborted) status.textContent = error instanceof Error && error.name !== "TimeoutError"
        ? error.message : "The PNG took too long. Try again, or use Copy as text.";
    } finally { png.textContent = "Download PNG"; png.disabled = false; withoutLinked.disabled = false; }
  }
  const actions = h("div", {});
  Object.assign(actions.style, { display: "flex", flexWrap: "wrap", gap: "8px" });
  fill(actions, png, copy);
  const element = h("section", { className: "card-export", ariaLabel: "Export your bio" },
    actions,
    h("p", { className: "help-text" }, "Export this preview, including unsaved edits. Contact details stay private."),
    status, withoutLinked, manual,
  );
  return { element, dispose() { lifetime.abort(); for (const url of downloads) URL.revokeObjectURL(url); downloads.clear(); element.remove(); } };
}
