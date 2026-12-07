import { t } from "./i18n.ts";
import { maxBioPictures, maxPictureBytes, maxPictureDataLength, type BioPicture } from "../pictures.ts";
import { button, fill, h } from "./dom.ts";
import type { Draft } from "./mvp-types.ts";

type PictureDraft = Draft & { pictures: BioPicture[] };

async function pictureData(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > maxPictureBytes || !file.size) {
    throw new Error(t("Choose a PNG, JPEG, or WebP image up to 2 MB."));
  }
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(t("The file couldn’t be read. Try choosing it again.")));
    reader.readAsDataURL(file);
  });
  if (url.length > maxPictureDataLength) throw new Error(t("Choose an image up to 2 MB."));
  const image = new Image();
  image.src = url;
  try { await image.decode(); } catch { throw new Error(t("This file couldn’t be opened as an image.")); }
  if (image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error(t("Choose an image up to 16 megapixels."));
  return url;
}

export type TagUpload = {
  element: HTMLElement;
  focus(): void;
  isReading(): boolean;
  announce(message: string): void;
  dispose(): void;
};

/** Your own picture for one starred tag. The file stays in the bio draft until Save, like tags and colors. */
export function createTagUpload(tag: { id: string; name: string }, read: () => PictureDraft, changed: () => void): TagUpload {
  let active = true;
  let revision = 0;
  let pending = 0;
  const status = h("p", { className: "help-text", role: "status" });
  const row = h("div", { className: "picture-upload-row" });
  const element = h("div", { className: "picture-upload" },
    h("p", { className: "help-text" }, t("Use your own work or pictures you have permission to share. We resize images and remove embedded metadata when saving.")),
    row,
    h("p", { className: "help-text" }, t("PNG, JPEG, or WebP, up to 2 MB each, and up to five pictures per bio. Save bio to keep your changes. Pictures are public only while this bio is published.")),
    h("p", { className: "help-text" }, t("Unstarring or removing this tag also removes its picture when you save.")),
    status,
  );

  function updateReadingControls() {
    row.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")
      .forEach(control => { control.disabled = pending > 0; });
  }

  function render() {
    revision += 1;
    const draft = read();
    const picture = draft.pictures.find(row => row.tag === tag.id);
    const file = h("input", { className: "picture-upload-input", type: "file", accept: "image/png,image/jpeg,image/webp", ariaLabel: t("{action} picture for {name}", { action: t(picture ? "Replace" : "Add"), name: tag.name }) });
    const label = h("label", { className: "picture-upload-label" },
      h("span", { className: "picture-upload-name", textContent: picture ? t("Replace your picture") : t("Choose a picture") }), file);
    const credit = h("input", { className: "picture-upload-credit-input", type: "text", maxLength: 100, value: picture?.credit ?? "", ariaLabel: t("Picture credit for {name}", { name: tag.name }), placeholder: t("e.g. Art by me") });
    credit.addEventListener("input", () => {
      const current = read();
      if (pending || current !== draft) return;
      const selected = current.pictures.find(row => row.tag === tag.id);
      if (selected) { selected.credit = credit.value; changed(); }
    });
    file.addEventListener("change", async () => {
      const selected = file.files?.[0];
      if (!selected) return;
      if (pending) {
        status.textContent = t("Wait for your picture to finish loading before changing another picture.");
        file.value = "";
        return;
      }
      if (!picture && draft.pictures.length >= maxBioPictures) {
        status.textContent = t("This bio already has five pictures. Remove one before adding another.");
        file.value = "";
        return;
      }
      const current = revision;
      pending += 1;
      updateReadingControls();
      status.textContent = t("Reading your picture…");
      try {
        const url = await pictureData(selected);
        if (!active || current !== revision || read() !== draft) return;
        draft.pictures = draft.pictures.filter(row => row.tag !== tag.id).concat({ tag: tag.id, url, credit: picture?.credit ?? "" });
        changed();
        render();
        status.textContent = t("Picture added to your draft. Save bio to keep it.");
      } catch (error) {
        if (active && current === revision) status.textContent = error instanceof Error ? error.message : t("The picture couldn’t be read.");
      } finally {
        pending -= 1;
        file.value = "";
        if (active) updateReadingControls();
      }
    });
    fill(row, label);
    if (picture) {
      const thumbnail = h("img", { className: "picture-upload-preview", src: picture.url, alt: t("Your picture for {name}", { name: tag.name }) });
      row.append(thumbnail, h("label", { className: "picture-upload-credit" }, t("Credit (optional)"), credit),
        button(t("Remove picture"), () => {
          if (pending || read() !== draft) return;
          draft.pictures = draft.pictures.filter(row => row.tag !== tag.id);
          changed(); render(); status.textContent = t("Picture removed from your draft. Save bio to keep this change.");
          row.querySelector<HTMLInputElement>(".picture-upload-input")?.focus();
        }, { className: "picture-picker-button", ariaLabel: t("Remove picture for {name}", { name: tag.name }) }),
      );
    }
    updateReadingControls();
  }

  render();
  return {
    element,
    focus: () => row.querySelector<HTMLInputElement>(".picture-upload-input")?.focus(),
    isReading: () => pending > 0,
    announce(message) { status.textContent = message; },
    dispose() { active = false; revision += 1; },
  };
}
