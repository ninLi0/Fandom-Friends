/**
 * The pictures on a bio card: a row of prints under the name, and a small round picture beside each tag.
 *
 * The live preview, public page, and discovery results use these same layouts for curated and imported pictures.
 */
import { isCatalogPicture } from "../catalog/picture.ts";
import { pictureCredit, pictureOf, picturesFor } from "../seed/pictures.ts";
import { isSourcedCharacter, isSourcedFandom, type Catalog, type CatalogPicture, type Tag } from "./mvp-types.ts";

/** The row of prints holds at most this many places; with more pictures the last place says how many are left. */
const PRINTS = 6;

type PictureShape = "portrait" | "square" | "landscape" | "wide";

// The editor rebuilds the preview as its fields change. Reuse the shape once an image has loaded.
const pictureShapes = new Map<string, PictureShape>();

const escape = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Every picture is asked for without saying which page wanted it, and only once it is near the screen. */
const image = (className: string, source: string, alt: string): string =>
  `<img class="${className}" src="${escape(source)}" alt="${escape(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;

export function catalogPictureImage(picture: CatalogPicture, className: string, alt = ""): string {
  return isCatalogPicture(picture) ? image(className, picture.url, alt) : "";
}

export function catalogPictureCredit(picture: CatalogPicture): string {
  if (!isCatalogPicture(picture)) return "";
  const licensed = picture.license ? ` · <a href="${escape(picture.license)}" target="_blank" rel="noopener noreferrer">License</a>` : "";
  return `<a href="${escape(picture.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(picture.credit)}</a>${licensed}`;
}

/** The names of the tags this one lies directly under. A catalog may hold them as tag identities or as names. */
const under = (tag: Tag, catalog: Catalog): string[] =>
  tag.parents.map((parent) => catalog.tags.find((other) => other.id === parent)?.name ?? parent);

function hasCuratedArt(tag: Tag): boolean {
  return !isSourcedFandom(tag.id) && !isSourcedCharacter(tag.id);
}

function curatedPictures(tag: Tag, catalog: Catalog) {
  return hasCuratedArt(tag) ? picturesFor(tag.name, under(tag, catalog)) : [];
}

/** The row of prints under the name: each tag's own picture, in the order the card lists its tags. */
export function pictureRow(tags: readonly Tag[]): string {
  const prints = tags.flatMap((tag) => {
    if (tag.picture) {
      const print = catalogPictureImage(tag.picture, "card-picture-image", tag.name);
      const shape = pictureShapes.get(tag.picture.url) ?? "landscape";
      if (print) return [`<figure class="card-picture card-picture-imported" data-picture-shape="${shape}">${print}</figure>`];
    }
    const picture = hasCuratedArt(tag) ? pictureOf(tag.name) : undefined;
    return picture ? [`<figure class="card-picture">${image("card-picture-image", picture.image, tag.name)}</figure>`] : [];
  });
  if (prints.length === 0) return "";
  const shown = prints.length > PRINTS ? prints.slice(0, PRINTS - 1) : prints;
  const more = prints.length - shown.length;
  return `<div class="card-pictures">${shown.join("")}${more ? `<p class="card-picture card-picture-more" aria-label="and ${more} more">+${more}</p>` : ""}</div>`;
}

/** The small round pictures before a tag's name: its own, or for a pairing its two characters'. */
export function tagPictures(tag: Tag, catalog: Catalog): string {
  const sourced = tag.picture ? catalogPictureImage(tag.picture, "card-avatar sourced-picture") : "";
  const avatars = sourced || curatedPictures(tag, catalog).map((picture) => image("card-avatar", picture.image, "")).join("");
  if (!avatars) return "";
  // The name is written right after these, so the pictures add nothing for a screen reader.
  return `<span class="card-avatars" aria-hidden="true">${avatars}</span>`;
}

/** Says where the pictures come from. Shown on every card that shows a picture, and on no other. */
export function pictureCreditLine(tags: readonly Tag[], catalog: Catalog): string {
  const credits: string[] = [];
  if (tags.some((tag) => !isCatalogPicture(tag.picture) && curatedPictures(tag, catalog).length > 0)) {
    const [before, after] = pictureCredit.text.split("AniList");
    credits.push(`${escape(before ?? "")}<a href="${escape(pictureCredit.page)}" target="_blank" rel="noopener noreferrer">AniList</a>${escape(after ?? "")}`);
  }
  for (const { name, picture } of tags) {
    if (!picture) continue;
    const credit = catalogPictureCredit(picture);
    if (credit) credits.push(`${escape(name)} · ${credit}`);
  }
  return credits.length ? `<div class="card-credit">${credits.map((credit) => `<p>${credit}</p>`).join("")}</div>` : "";
}

function sizeImportedPicture(loaded: HTMLImageElement): void {
  const frame = loaded.closest<HTMLElement>(".card-picture-imported");
  if (!frame || !loaded.naturalWidth || !loaded.naturalHeight) return;

  const ratio = loaded.naturalWidth / loaded.naturalHeight;
  let shape: PictureShape = "portrait";
  if (ratio >= 2.2) shape = "wide";
  else if (ratio >= 1.2) shape = "landscape";
  else if (ratio >= 0.85) shape = "square";

  frame.dataset.pictureShape = shape;
  const source = loaded.getAttribute("src");
  if (source) pictureShapes.set(source, shape);
}

/** Sizes imported pictures when loaded and removes broken pictures. Call once to capture both events. */
export function hideBrokenCardPictures(root: Document = document): void {
  root.addEventListener("load", (event) => {
    if (event.target instanceof HTMLImageElement) sizeImportedPicture(event.target);
  }, true);
  root.querySelectorAll<HTMLImageElement>(".card-picture-imported .card-picture-image").forEach(sizeImportedPicture);

  root.addEventListener(
    "error",
    (event) => {
      const failed = event.target;
      if (!(failed instanceof HTMLImageElement)) return;
      if (failed.classList.contains("card-avatar")) {
        const group = failed.parentElement;
        failed.remove();
        if (group && group.childElementCount === 0) {
          group.closest(".card-tag")?.classList.remove("has-picture");
          group.remove();
        }
      } else if (failed.classList.contains("card-picture-image")) {
        const row = failed.closest(".card-pictures");
        failed.closest(".card-picture")?.remove();
        if (row && row.querySelector(".card-picture-image") === null) row.remove();
      } else if (failed.classList.contains("catalog-picture")) {
        failed.remove();
      }
    },
    true,
  );
}

/** The styles for the pictures. They use the card's own colors, so they follow its color scheme. */
export const cardPictureStyles = `
.card.bio-card .card-pictures { display: flex; gap: 10px; margin: 4px 0 24px; padding: 4px 3px 6px; position: relative; z-index: 1; }
.card.bio-card .card-picture { flex: 1 1 0; min-width: 0; max-width: 96px; margin: 0; aspect-ratio: 2 / 3; overflow: hidden; border-radius: 10px; border: 3px solid #fff; background: var(--card-soft); box-shadow: 0 0 0 1px var(--card-line), 0 8px 16px #1b2a5a22; transform: rotate(-2.2deg); }
.card.bio-card .card-picture:nth-child(2n) { transform: rotate(1.6deg) translateY(4px); }
.card.bio-card .card-picture:nth-child(3n) { transform: rotate(-.7deg) translateY(-2px); }
.card.bio-card .card-picture-image { display: block; width: 100%; height: 100%; object-fit: cover; object-position: center 18%; }
.card.bio-card .card-pictures:has(.card-picture-imported) { flex-wrap: wrap; align-items: center; row-gap: 14px; }
.card.bio-card :where(.card-pictures:has(.card-picture-imported)) .card-picture { flex-basis: 52px; }
.card.bio-card .card-picture-imported .card-picture-image { object-position: center; }
.card.bio-card .card-picture-imported[data-picture-shape="square"] { flex: 1.15 1 60px; max-width: min(114px, 100%); aspect-ratio: 1; }
.card.bio-card .card-picture-imported[data-picture-shape="landscape"] { flex: 1.5 1 76px; max-width: min(144px, 100%); aspect-ratio: 3 / 2; }
.card.bio-card .card-picture-imported[data-picture-shape="wide"] { display: grid; place-items: center; flex: 1.7 1 86px; max-width: min(164px, 100%); min-height: 32px; aspect-ratio: auto; }
.card.bio-card .card-picture-imported[data-picture-shape="wide"] .card-picture-image { height: auto; max-height: 64px; object-fit: contain; padding: 2px 4px; }
.card.bio-card .card-picture-more { display: grid; place-items: center; color: var(--card-accent); font-size: 15px; font-weight: 750; line-height: 1; }
.card.bio-card .card-tag.has-picture { display: inline-flex; align-items: center; gap: 7px; }
.card.bio-card:is([data-layout="minimal"],[data-layout="Spotlight"]) .card-tag.has-picture:not(:last-child)::after { margin-left: -7px; }
.card.bio-card .card-avatars { display: inline-flex; flex: none; }
.card.bio-card .card-avatar { display: block; width: 28px; height: 28px; max-width: none; border-radius: 50%; object-fit: cover; object-position: center 12%; border: 2px solid #fff; background: var(--card-soft); box-shadow: 0 0 0 1px var(--card-line); }
.card.bio-card .card-avatar + .card-avatar { margin-left: -10px; }
.card.bio-card .card-avatar.sourced-picture { object-fit: contain; object-position: center; }
.card.bio-card .card-credit { margin: 20px 0 0; font-size: 10px; line-height: 1.5; color: var(--card-accent); position: relative; z-index: 1; }
.card.bio-card .card-credit p { margin: 0; }
.card.bio-card .card-credit a { color: inherit; }
@media (max-width: 540px) {
.card.bio-card .card-pictures { gap: 7px; }
.card.bio-card .card-picture { border-width: 2px; border-radius: 8px; }
}
@media (prefers-reduced-motion: no-preference) {
.card.bio-card .card-picture { transition: transform .18s ease; }
.card.bio-card .card-picture:hover { transform: rotate(0deg) translateY(-3px) scale(1.04); }
}
`;
