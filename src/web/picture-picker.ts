import type { CommonsPictureResult as PictureChoice } from "../catalog/commons.ts";
import { catalogPictureCredit, catalogPictureImage } from "./card-pictures.ts";
import { fill, h } from "./dom.ts";

export type { PictureChoice };

type PicturePickerOptions = {
  name: string;
  query: string;
  search(text: string): Promise<PictureChoice[]>;
  signal?: AbortSignal;
};

/** Offers Commons pictures and returns the one the person confirms. */
export async function chooseTagPicture({ name, query, search, signal }: PicturePickerOptions): Promise<PictureChoice | null> {
  if (signal?.aborted) return null;
  const opener = document.activeElement;
  const heading = h("h2", { id: "picture-picker-title", textContent: `Find a picture for ${name}` });
  const input = h("input", { type: "search", value: query, maxLength: 200, required: true, autocomplete: "off", autofocus: true });
  const form = h("form", { className: "picture-picker-search" },
    h("label", {}, "Search Wikimedia Commons", input),
    h("button", { type: "submit", className: "picture-picker-button", textContent: "Search" }),
  );
  const status = h("p", { className: "picture-picker-status", role: "status" });
  const results = h("ul", { className: "picture-picker-grid", ariaLabel: "Image results" });
  const cancel = h("button", { type: "button", className: "picture-picker-button", textContent: "Cancel" });
  const use = h("button", { type: "button", className: "picture-picker-button primary", textContent: "Use image", disabled: true });
  const dialog = h("dialog", { className: "picture-picker" }, heading, form,
    h("div", { className: "picture-picker-results" }, status, results),
    h("div", { className: "picture-picker-actions" }, cancel, use),
  );
  dialog.setAttribute("aria-labelledby", heading.id);

  let selected: PictureChoice | null = null;
  let selectedButton: HTMLButtonElement | undefined;
  let confirmed: PictureChoice | null = null;
  let revision = 0;

  function option(choice: PictureChoice) {
    const title = choice.title.replace(/^File:/iu, "").replaceAll("_", " ");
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

  async function load() {
    const request = ++revision;
    const text = input.value.trim();
    selected = null;
    selectedButton = undefined;
    use.disabled = true;
    fill(results);
    if (!text) {
      status.textContent = "Enter a search term to find images.";
      return;
    }
    status.textContent = "Searching for images…";
    try {
      const pictures = await search(text);
      if (request !== revision || !dialog.open) return;
      fill(results, ...pictures.map(option));
      status.textContent = pictures.length ? "" : "No reusable images found. Try a different search.";
    } catch (error) {
      if (request !== revision || !dialog.open) return;
      status.textContent = error instanceof Error ? error.message : "Image search is unavailable. Try again.";
    }
  }

  const close = () => dialog.close();
  cancel.addEventListener("click", close);
  use.addEventListener("click", () => {
    confirmed = selected;
    close();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void load();
  });

  document.body.append(dialog);
  try {
    await new Promise<void>((resolve) => {
      dialog.addEventListener("close", () => resolve(), { once: true });
      signal?.addEventListener("abort", close, { once: true });
      dialog.showModal();
      void load();
    });
    return signal?.aborted ? null : confirmed;
  } finally {
    signal?.removeEventListener("abort", close);
    dialog.remove();
    if (!signal?.aborted && opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
  }
}
