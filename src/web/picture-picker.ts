import { t } from "./i18n.ts";
import type { CommonsPictureResult as PictureChoice } from "../catalog/commons.ts";
import type { PictureChoice as SearchResult } from "../catalog/picture.ts";
import { catalogPictureCredit, catalogPictureImage } from "./card-pictures.ts";
import { fill, h } from "./dom.ts";
import { isCloseLabel } from "./picture-match.ts";
import type { TagUpload } from "./picture-editor.ts";

export type { PictureChoice };
/** The anime and manga catalog. Its key, name and label live only here. */
const anime = { source: "anilist", name: "AniList", label: "AniList (anime and manga)" } as const;
export type PictureSource = typeof anime.source | "commons";
type View = PictureSource | "upload";

type PicturePickerOptions = {
  name: string;
  query: string;
  /** Catalog search, given only for tags where a catalog picture is allowed. */
  search?: (text: string, source: PictureSource) => Promise<SearchResult[]>;
  /** The person's own picture for this tag. */
  upload: TagUpload;
  /** Open on the upload view, as when the tag already has an uploaded picture. */
  startOnUpload?: boolean;
  signal?: AbortSignal;
};

const viewNames: Record<View, string> = { [anime.source]: anime.label, commons: "Wikimedia Commons", upload: "Upload your own" };
const sourceNames: Record<PictureSource, string> = { [anime.source]: anime.name, commons: "Wikimedia Commons" };

/** One dialog for a tag's picture: a catalog search, or the person's own upload. Returns the catalog picture the person confirms. */
export async function chooseTagPicture({ name, query, search, upload, startOnUpload = false, signal }: PicturePickerOptions): Promise<PictureChoice | null> {
  if (signal?.aborted) { upload.dispose(); return null; }
  const opener = document.activeElement;
  let view: View = search && !startOnUpload ? anime.source : "upload";
  const heading = h("h2", { id: "picture-picker-title", textContent: t("Picture for {name}", { name }) });
  const input = h("input", { type: "search", value: query, maxLength: 200, required: true, autocomplete: "off", autofocus: view !== "upload" });
  const searchLabel = h("span");
  const form = h("form", { className: "picture-picker-search" },
    h("label", {}, searchLabel, input),
    h("button", { type: "submit", className: "picture-picker-button", textContent: t("Search") }),
  );
  const fandomLink = h("a", { target: "_blank", rel: "noopener noreferrer", textContent: t("Search images on Fandom") });
  const fandomSearch = h("p", { className: "picture-picker-external" }, fandomLink);
  function updateFandomLink() {
    const text = input.value.trim();
    const params = new URLSearchParams({ scope: "cross-wiki", query: text, "ns[0]": "6", filter: "imageOnly" });
    fandomLink.href = `https://community.fandom.com/wiki/Special:Search?${params}`;
    fandomSearch.hidden = !text;
  }
  input.addEventListener("input", updateFandomLink);
  updateFandomLink();
  const status = h("p", { className: "picture-picker-status", role: "status" });
  const results = h("ul", { className: "picture-picker-grid", ariaLabel: t("Image results") });
  const catalog = h("div", { className: "picture-picker-view" }, h("div", {}, form, fandomSearch),
    h("div", { className: "picture-picker-results" }, status, results));
  const uploadView = h("div", { className: "picture-picker-view picture-picker-upload" }, upload.element);
  const views = (search ? [anime.source, "commons", "upload"] as const : []).map((key) => {
    const option = h("button", { type: "button", className: "picture-picker-source", textContent: t(viewNames[key]) });
    option.addEventListener("click", () => {
      if (view === key) return;
      show(key);
      if (key !== "upload") void load();
    });
    return [key, option] as const;
  });
  const switcher = views.length ? h("div", { className: "picture-picker-sources", role: "group", ariaLabel: t("Picture source") }, ...views.map(([, option]) => option)) : null;
  const cancel = h("button", { type: "button", className: "picture-picker-button", textContent: t("Close") });
  const use = h("button", { type: "button", className: "picture-picker-button primary", textContent: t("Use image"), disabled: true });
  const dialog = h("dialog", { className: "picture-picker" }, heading, switcher, catalog, uploadView,
    h("div", { className: "picture-picker-actions" }, cancel, use),
  );
  dialog.setAttribute("aria-labelledby", heading.id);

  let selected: PictureChoice | null = null;
  let selectedButton: HTMLButtonElement | undefined;
  let confirmed: PictureChoice | null = null;
  let revision = 0;

  function show(next: View) {
    view = next;
    for (const [key, option] of views) option.setAttribute("aria-pressed", String(key === next));
    catalog.hidden = next === "upload";
    uploadView.hidden = next !== "upload";
    use.hidden = next === "upload";
    if (next !== "upload") searchLabel.textContent = t("Search {source}", { source: t(sourceNames[next]) });
  }

  function option({ label, ...choice }: SearchResult) {
    const title = label?.trim() || choice.title.replace(/^File:/iu, "").replaceAll("_", " ");
    const thumbnail = catalogPictureImage(choice.picture, "catalog-picture");
    const button = h("button", { type: "button", className: "picture-picker-choice", ariaPressed: "false" },
      h("span", { className: "picture-picker-thumbnail", innerHTML: thumbnail }),
      h("span", { className: "picture-picker-caption", textContent: title, title }),
    );
    button.addEventListener("click", () => {
      selectedButton?.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-pressed", "true");
      selected = choice;
      selectedButton = button;
      use.disabled = false;
    });
    const credit = h("p", { className: "picture-picker-credit", title: choice.picture.credit, innerHTML: catalogPictureCredit(choice.picture) });
    return h("li", {}, button, credit);
  }

  /** The opening search moves to Commons by itself when the anime catalog has nothing close to the tag. A typed search never switches. */
  async function load(opening = false, fellBack = "") {
    if (!search || view === "upload") return;
    const source = view;
    const request = ++revision;
    const text = input.value.trim();
    selected = null;
    selectedButton = undefined;
    use.disabled = true;
    fill(results);
    if (!text) {
      status.textContent = t("Enter a search term to find images.");
      return;
    }
    status.textContent = fellBack ? t("{message} Searching Wikimedia Commons…", { message: fellBack }) : t("Searching {source}…", { source: t(sourceNames[source]) });
    let pictures: SearchResult[];
    try {
      pictures = await search(text, source);
    } catch (error) {
      if (request !== revision || !dialog.open) return;
      if (opening && source === anime.source) {
        show("commons");
        return load(false, t("{source} couldn’t be searched just now, so this shows Wikimedia Commons.", { source: anime.name }));
      }
      status.textContent = error instanceof Error ? error.message : t("Image search is unavailable. Try again.");
      return;
    }
    if (request !== revision || !dialog.open) return;
    if (opening && source === anime.source && !pictures.some(({ label }) => label && isCloseLabel(label, text))) {
      show("commons");
      return load(false, pictures.length
        ? t("{source} has no close match for “{query}”, so this shows Wikimedia Commons.", { source: anime.name, query: text })
        : t("{source} found nothing for “{query}”, so this shows Wikimedia Commons.", { source: anime.name, query: text }));
    }
    fill(results, ...pictures.map(option));
    status.textContent = [fellBack, pictures.length ? "" : t("No reusable images found. Try a different search.")].filter(Boolean).join(" ");
  }

  /** A picture that is still being read would be lost, so the dialog stays open until it is in the draft. */
  function waitForUpload() {
    if (!upload.isReading()) return false;
    show("upload");
    upload.announce(t("Wait for your picture to finish loading."));
    return true;
  }

  cancel.addEventListener("click", () => { if (!waitForUpload()) dialog.close(); });
  dialog.addEventListener("cancel", (event) => { if (waitForUpload()) event.preventDefault(); });
  use.addEventListener("click", () => {
    if (waitForUpload()) return;
    confirmed = selected;
    dialog.close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void load();
  });

  show(view);
  document.body.append(dialog);
  const close = () => dialog.close();
  try {
    await new Promise<void>((resolve) => {
      dialog.addEventListener("close", () => resolve(), { once: true });
      signal?.addEventListener("abort", close, { once: true });
      dialog.showModal();
      if (view === "upload") upload.focus();
      else void load(true);
    });
    return signal?.aborted ? null : confirmed;
  } finally {
    signal?.removeEventListener("abort", close);
    upload.dispose();
    dialog.remove();
    if (!signal?.aborted && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
  }
}
