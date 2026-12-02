import { maxBioPictures, maxPictureBytes, maxPictureDataLength, type BioPicture } from "../pictures.ts";
import { button, fill, h } from "./dom.ts";
import type { Catalog, Draft } from "./mvp-types.ts";

type PictureDraft = Draft & { pictures: BioPicture[] };

async function pictureData(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > maxPictureBytes || !file.size) {
    throw new Error("Choose a PNG, JPEG, or WebP image up to 2 MB.");
  }
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The file couldn’t be read. Try choosing it again."));
    reader.readAsDataURL(file);
  });
  if (url.length > maxPictureDataLength) throw new Error("Choose an image up to 2 MB.");
  const image = new Image();
  image.src = url;
  try { await image.decode(); } catch { throw new Error("This file couldn’t be opened as an image."); }
  if (image.naturalWidth * image.naturalHeight > 16_000_000) throw new Error("Choose an image up to 16 megapixels.");
  return url;
}

/** The file stays in the bio draft until Save, like tags and colors. */
export function createPictureEditor(read: () => { draft: PictureDraft; catalog: Catalog }, changed: () => void) {
  let active = true;
  let revision = 0;
  let pending = 0;
  const status = h("p", { className: "help-text", role: "status" });
  const rows = h("div", { className: "picture-upload-list" });
  const element = h("section", { className: "panel picture-editor", ariaLabel: "Your pictures" },
    h("h2", {}, "Your pictures"),
    h("p", { className: "help-text" }, "Add a picture to a starred tag. Up to five PNG, JPEG, or WebP images per bio, 2 MB each. Save bio to keep your changes. Pictures are public only while this bio is published."),
    h("p", { className: "help-text" }, "Use your own work or pictures you have permission to share. We resize images and remove embedded metadata when saving."),
    h("p", { className: "help-text" }, "Unstarring or removing a tag also removes its picture when you save."),
    rows, status,
  );

  function updateReadingControls() {
    rows.querySelectorAll<HTMLInputElement | HTMLButtonElement>("input, button")
      .forEach(control => { control.disabled = pending > 0; });
  }

  function render() {
    revision += 1;
    const { draft, catalog } = read();
    const stars = catalog.tags.filter(tag => draft.tagIds.includes(tag.id) && draft.starredTagIds.includes(tag.id));
    fill(rows, ...stars.map(tag => {
      const picture = draft.pictures.find(row => row.tag === tag.id);
      const file = h("input", { className: "picture-upload-input", type: "file", accept: "image/png,image/jpeg,image/webp", ariaLabel: `${picture ? "Replace" : "Add"} picture for ${tag.name}` });
      const label = h("label", { className: "picture-upload-label" },
        h("span", { className: "picture-upload-name", textContent: tag.name }), file);
      const credit = h("input", { className: "input", type: "text", maxLength: 100, value: picture?.credit ?? "", ariaLabel: `Picture credit for ${tag.name}`, placeholder: "e.g. Art by me" });
      credit.addEventListener("input", () => {
        const current = read().draft;
        if (pending || current !== draft) return;
        const selected = current.pictures.find(row => row.tag === tag.id);
        if (selected) { selected.credit = credit.value; changed(); }
      });
      file.addEventListener("change", async () => {
        const selected = file.files?.[0];
        if (!selected) return;
        if (pending) {
          status.textContent = "Wait for your picture to finish loading before changing another picture.";
          file.value = "";
          return;
        }
        if (!picture && draft.pictures.length >= maxBioPictures) {
          status.textContent = "This bio already has five pictures. Remove one before adding another.";
          file.value = "";
          return;
        }
        const current = revision;
        pending += 1;
        updateReadingControls();
        status.textContent = "Reading your picture…";
        try {
          const url = await pictureData(selected);
          if (!active || current !== revision || read().draft !== draft) return;
          draft.pictures = draft.pictures.filter(row => row.tag !== tag.id).concat({ tag: tag.id, url, credit: picture?.credit ?? "" });
          changed();
          render();
          status.textContent = "Picture added to your draft. Save bio to keep it.";
        } catch (error) {
          if (active && current === revision) status.textContent = error instanceof Error ? error.message : "The picture couldn’t be read.";
        } finally {
          pending -= 1;
          file.value = "";
          if (active) updateReadingControls();
        }
      });
      const row = h("div", { className: "picture-upload-row" }, label);
      if (picture) {
        const thumbnail = h("img", { className: "picture-upload-preview", src: picture.url, alt: `Your picture for ${tag.name}` });
        row.append(thumbnail, h("label", { className: "field-label picture-upload-credit" }, "Credit (optional)", credit),
          button("Remove picture", () => {
            if (pending || read().draft !== draft) return;
            draft.pictures = draft.pictures.filter(row => row.tag !== tag.id);
            changed(); render(); status.textContent = "Picture removed from your draft. Save bio to keep this change.";
          }, { className: "button ghost small", ariaLabel: `Remove picture for ${tag.name}` }),
        );
      }
      return row;
    }));
    if (!stars.length) fill(rows, h("p", { className: "help-text" }, "Star a tag above to add your own picture beside it."));
    updateReadingControls();
  }
  return { element, render, isReading: () => pending > 0, dispose() { active = false; revision += 1; element.remove(); } };
}
