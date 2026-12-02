/**
 * The pictures on a bio card: the window at the top, and a small round picture beside each tag.
 *
 * A tag's picture is either one the team chose (a link in ../seed/pictures.ts, which the browser loads from
 * AniList) or one imported with the tag from the fandom catalog (a licensed Wikimedia Commons image). This file
 * only decides where they go on the card. mvp-card.ts calls these while it writes the card, so the live preview,
 * the public page, and the search results all show the same thing. A card with no pictures shows its color
 * scheme's foil art in the window instead, drawn here. The styles are in card-styles.ts.
 */
import { isCatalogPicture } from "../catalog/picture.ts";
import { pictureCredit, pictureOf, picturesFor } from "../seed/pictures.ts";
import { isSourcedCharacter, isSourcedFandom, type Catalog, type CatalogPicture, type Tag } from "./mvp-types.ts";

/** The window holds at most this many pictures; a card with more shows the first ones. */
const PANES = 4;
/** The row of small portraits in the quiet layout holds at most this many. */
const STAMPS = 5;

// An imported picture may be a poster or a wide logo. An upright one fills its frame. Any other is shown whole in
// the window, and left out of the small upright frames, where it would be too small to read. A wide logo is also
// left off the round picture beside a tag, for the same reason.
// The editor rebuilds the preview as its fields change, so each picture's width over its height is kept here once
// it has loaded.
const importedRatios = new Map<string, number>();
const isUpright = (ratio: number | undefined): boolean => ratio !== undefined && ratio <= 0.9;
const isNotUpright = (ratio: number | undefined): boolean => ratio !== undefined && ratio > 0.9;
const isWideLogo = (ratio: number | undefined): boolean => ratio !== undefined && ratio > 1.5;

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

/** A tag's own picture for the window: the one imported with it, or else the one the team chose for its name. */
interface Shown { name: string; source: string; imported: boolean }

function shownPicture(tag: Tag): Shown | undefined {
  if (tag.picture && isCatalogPicture(tag.picture)) return { name: tag.name, source: tag.picture.url, imported: true };
  const picture = hasCuratedArt(tag) ? pictureOf(tag.name) : undefined;
  return picture ? { name: tag.name, source: picture.image, imported: false } : undefined;
}

const shownImage = ({ name, source, imported }: Shown): string =>
  image(imported ? `fc-pic fc-imported${isUpright(importedRatios.get(source)) ? " fc-fill" : ""}` : "fc-pic", source, name);

/** A four-pointed sparkle centered at (x, y). */
const spark = (x: number, y: number, r: number): string =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`;

/**
 * The foil emblem of each color scheme, drawn around (150, 142) in a 300 by 300 field. Original drawings.
 * "Custom" is for a color the person picked themself.
 */
const emblems: Record<string, () => string> = {
  Custom: () =>
    `<circle class="fc-s" cx="150" cy="142" r="80" stroke-width="1.4" stroke-dasharray="1 9"/>` +
    `<path class="fc-e" d="${spark(138, 152, 64)}"/><path class="fc-e2" d="${spark(206, 92, 26)}"/><path class="fc-e" d="${spark(214, 198, 12)}"/><path class="fc-e2" d="${spark(84, 84, 9)}"/>`,
  Ocean: () =>
    `<circle class="fc-s" cx="150" cy="142" r="80" stroke-width="1.4" stroke-dasharray="1 9"/><circle class="fc-s" cx="150" cy="142" r="64" stroke-width="3"/>` +
    `<g class="fc-s" stroke-width="7"><path d="M102 122q12-13 24 0t24 0 24 0 24 0"/><path d="M96 146q13.5-13 27 0t27 0 27 0 27 0"/><path d="M102 170q12-13 24 0t24 0 24 0 24 0"/></g>` +
    `<path class="fc-e" d="${spark(204, 84, 15)}"/><path class="fc-e" d="${spark(94, 206, 9)}"/>`,
  Sunset: () =>
    `<path class="fc-e" d="M102 158a48 48 0 0 1 96 0z"/>` +
    `<g class="fc-s" stroke-width="6">${[0, 30, 60, 90, 120, 150, 180]
      .map((a) => {
        const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
        return `<path d="M${(150 - 60 * c).toFixed(1)} ${(158 - 60 * s).toFixed(1)}L${(150 - 80 * c).toFixed(1)} ${(158 - 80 * s).toFixed(1)}"/>`;
      })
      .join("")}<path d="M84 174h132M106 190h88M128 206h44"/></g>`,
  Forest: () =>
    `<path class="fc-s" d="M150 232C146 186 153 132 150 80" stroke-width="4"/>` +
    [[206, 1], [176, 0.9], [146, 0.8], [118, 0.68]]
      .map(([y, s]) => {
        const lx = 150 - 27 * s!, rx = 150 + 27 * s!;
        return `<ellipse class="fc-e" cx="${lx}" cy="${y! - 12}" rx="${27 * s!}" ry="${11 * s!}" transform="rotate(30 ${lx} ${y! - 12})"/><ellipse class="fc-e" cx="${rx}" cy="${y! - 26}" rx="${27 * s!}" ry="${11 * s!}" transform="rotate(-30 ${rx} ${y! - 26})"/>`;
      })
      .join("") +
    `<ellipse class="fc-e" cx="150" cy="64" rx="10" ry="21"/>`,
  Parchment: () =>
    `<circle class="fc-s" cx="150" cy="142" r="62" stroke-width="1.6" stroke-dasharray="1 8"/><circle class="fc-s" cx="150" cy="142" r="48" stroke-width="3"/>` +
    `<path class="fc-e2" d="${spark(150, 142, 42)}" transform="rotate(45 150 142)" opacity=".8"/><path class="fc-e" d="${spark(150, 142, 80)}"/><circle class="fc-dot" cx="150" cy="142" r="6"/>`,
  Midnight: () =>
    `<circle class="fc-s" cx="150" cy="142" r="84" stroke-width="1.2" stroke-dasharray="1 9"/>` +
    `<path class="fc-e" d="M149.7 76A66 66 0 1 0 212.3 163.7A54 54 0 1 1 149.7 76Z"/>` +
    `<path class="fc-e2" d="${spark(188, 126, 18)}"/><path class="fc-e2" d="${spark(216, 168, 8)}"/><path class="fc-e2" d="${spark(172, 84, 6)}"/>`,
  Sakura: () =>
    [0, 72, 144, 216, 288].map((a) => `<path class="fc-e" d="M150 144C120 118 122 84 142 66L150 76L158 66C178 84 180 118 150 144Z" transform="rotate(${a} 150 144)"/>`).join("") +
    [36, 108, 180, 252, 324].map((a) => `<circle class="fc-dot" cx="150" cy="122" r="3.4" transform="rotate(${a} 150 144)"/>`).join("") +
    `<circle class="fc-dot" cx="150" cy="144" r="8"/><path class="fc-e2" d="M226 88C214 82 214 70 222 64L226 68L230 64C238 70 238 82 226 88Z"/><path class="fc-e2" d="M76 190C66 185 66 175 73 170L76 173L79 170C86 175 86 185 76 190Z" transform="rotate(-30 76 180)"/>`,
};

const clouds =
  `<path class="fc-cloud" d="M0 300V268Q28 240 60 262Q88 230 124 256Q150 236 180 258Q214 232 246 260Q276 244 300 266V300Z" opacity=".5"/>` +
  `<path class="fc-cloud" d="M0 300V284Q40 262 80 282Q120 258 160 280Q204 258 240 282Q272 268 300 284V300Z" opacity=".7"/>`;

/** The foil art of a color scheme: its emblem among sparkles over clouds. `banner` draws it for a slim strip. */
export function editionArt(palette: string, banner = false): string {
  const emblem = (Object.hasOwn(emblems, palette) ? emblems[palette]! : emblems.Ocean!)();
  if (banner) {
    const stars = [[44, 40, 9], [120, 128, 6], [170, 52, 5], [236, 150, 4], [392, 34, 5], [436, 130, 8], [508, 62, 10], [566, 140, 5], [84, 92, 4]]
      .map(([x, y, r]) => `<path d="${spark(x!, y!, r!)}"/>`)
      .join("");
    return `<svg class="fc-art" viewBox="0 0 600 188" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="fc-e" opacity=".85">${stars}</g><g transform="translate(0 -112) scale(2 1)">${clouds}</g><g transform="translate(222 20) scale(.52)">${emblem}</g></svg>`;
  }
  const stars = [[50, 62, 10], [252, 50, 8], [240, 208, 11], [58, 216, 7], [88, 124, 4], [216, 108, 5], [150, 30, 5], [36, 150, 4], [266, 142, 4]]
    .map(([x, y, r]) => `<path d="${spark(x!, y!, r!)}"/>`)
    .join("");
  return `<svg class="fc-art" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="fc-e" opacity=".85">${stars}</g>${clouds}${emblem}</svg>`;
}

/**
 * The card's pictures, arranged for its layout. Each is a listed tag's own picture, series first.
 * Every picture stands upright, as it was drawn: none is cut into a strip.
 *
 * - "poster": one window on top with up to four pictures.
 * - "columns": the first picture in a tall arch, and up to two small portraits side by side under it.
 * - "minimal": a row of up to five small portraits, like a strip of stamps.
 *
 * The color scheme's foil art lies underneath, so it shows when a card has no pictures or none of them load.
 */
export function cardWindow(tags: readonly Tag[], palette: string, layout: "poster" | "columns" | "minimal" = "poster"): string {
  const all = tags.flatMap((tag) => shownPicture(tag) ?? []);
  // The two layouts with small upright frames leave out a picture already known to be a wide logo.
  const own = layout === "poster" ? all : all.filter(({ source, imported }) => !imported || !isNotUpright(importedRatios.get(source)));
  const framed = (className: string, shown: readonly Shown[]): string =>
    shown.map((picture) => `<figure class="${className}">${shownImage(picture)}</figure>`).join("");
  const frame = (count: number, panes: string, banner = false): string =>
    `<div class="fc-win${count ? " has-pics" : ""}"${count ? ` data-n="${count}"` : ""}>${editionArt(palette, banner)}${count ? `<div class="fc-panes">${panes}</div>` : ""}</div>`;
  if (layout === "minimal") {
    const stamps = framed("fc-stamp", own.slice(0, STAMPS));
    // The slim strip of foil art is hidden while the stamps are there.
    return `${stamps ? `<div class="fc-stamps">${stamps}</div>` : ""}${frame(0, "", true)}`;
  }
  if (layout === "columns") {
    const minis = framed("fc-mini", own.slice(1, 3));
    return `<div class="fc-side">${frame(Math.min(own.length, 1), framed("fc-pane", own.slice(0, 1)))}${minis ? `<div class="fc-minis">${minis}</div>` : ""}</div>`;
  }
  return frame(Math.min(own.length, PANES), framed("fc-pane", own.slice(0, PANES)));
}

/** The small round pictures before a tag's name: its own, or for a pairing its two characters'. */
export function tagPictures(tag: Tag, catalog: Catalog): string {
  const sourced = tag.picture && !isWideLogo(importedRatios.get(tag.picture.url)) ? catalogPictureImage(tag.picture, "fc-av fc-av-imported") : "";
  const avatars = sourced || curatedPictures(tag, catalog).map((picture) => image("fc-av", picture.image, "")).join("");
  if (!avatars) return "";
  // The name is written right after these, so the pictures add nothing for a screen reader.
  return `<span class="fc-avs" aria-hidden="true">${avatars}</span>`;
}

/** Says where the pictures come from. Shown on every card that shows a picture, and on no other. */
export function pictureCreditLine(tags: readonly Tag[], catalog: Catalog): string {
  const credits: string[] = [];
  if (tags.some((tag) => !isCatalogPicture(tag.picture) && curatedPictures(tag, catalog).length > 0)) {
    const [before, after] = pictureCredit.text.split("AniList");
    credits.push(`${escape(before ?? "")}<a href="${escape(pictureCredit.page)}" target="_blank" rel="noopener noreferrer">AniList</a>${escape(after ?? "")}`);
  }
  // An imported picture carries its own author and license, which its license asks to be shown.
  for (const { name, picture } of tags) {
    if (!picture) continue;
    const credit = catalogPictureCredit(picture);
    if (credit) credits.push(`${escape(name)} · ${credit}`);
  }
  return credits.length ? `<span class="fc-credit">${credits.map((credit) => `<span>${credit}</span>`).join("")}</span>` : "";
}

/**
 * Once an imported picture has loaded: an upright one fills its frame, and a wide one stays whole, like a logo on
 * a mat. A wide one that landed in a small upright frame is taken out, as cardWindow would have left it out.
 */
function fitImportedPicture(loaded: HTMLImageElement): void {
  const inWindow = loaded.classList.contains("fc-imported");
  if ((!inWindow && !loaded.classList.contains("fc-av-imported")) || !loaded.naturalWidth || !loaded.naturalHeight) return;
  const ratio = loaded.naturalWidth / loaded.naturalHeight;
  const source = loaded.getAttribute("src");
  if (source) importedRatios.set(source, ratio);
  if (!inWindow) {
    if (isWideLogo(ratio)) takeOffTag(loaded);
    return;
  }
  loaded.classList.toggle("fc-fill", isUpright(ratio));
  if (isNotUpright(ratio) && loaded.closest(".fc-mini, .fc-stamp, .fc-side")) takeOffCard(loaded);
}

/** Takes a tag's round picture away, on a card or on a chosen-tag pill in the editor. */
function takeOffTag(picture: HTMLImageElement): void {
  const group = picture.parentElement;
  picture.remove();
  if (group && group.childElementCount === 0) {
    group.closest(".fc-tag, .tag-chip")?.classList.remove("has-pic");
    group.remove();
  }
}

/** Takes one of the window's pictures off its card. The pictures that are left close ranks. */
function takeOffCard(picture: HTMLImageElement): void {
  const small = picture.closest(".fc-mini, .fc-stamp");
  const frame = picture.closest(".fc-win");
  // Side by side: when the picture in the arch goes, the next small portrait steps up into it.
  const next = small ? null : frame?.parentElement?.querySelector(".fc-mini") ?? null;
  const stepping = next?.querySelector("img") ?? null;
  if (small || (next && stepping)) {
    const leaving = small ?? next!;
    const row = leaving.parentElement;
    if (stepping) picture.replaceWith(stepping);
    leaving.remove();
    if (row && row.childElementCount === 0) row.remove();
    return;
  }
  picture.closest(".fc-pane")?.remove();
  const left = frame?.querySelectorAll(".fc-pane").length ?? 0;
  if (frame && left === 0) {
    frame.classList.remove("has-pics");
    frame.removeAttribute("data-n");
    frame.querySelector(".fc-panes")?.remove();
  } else frame?.setAttribute("data-n", String(left));
}

/**
 * Fits imported pictures when they load, and takes a picture away when it cannot be loaded, so nothing ever
 * shows a broken image. On a card the pictures that are left close ranks, and the foil art shows when none are.
 * Call once. Neither event bubbles, so this listens on the way down instead.
 */
export function hideBrokenCardPictures(root: Document = document): void {
  root.addEventListener("load", (event) => {
    if (event.target instanceof HTMLImageElement) fitImportedPicture(event.target);
  }, true);
  root.querySelectorAll<HTMLImageElement>(".fc-pic.fc-imported, .fc-av.fc-av-imported").forEach(fitImportedPicture);

  root.addEventListener(
    "error",
    (event) => {
      const failed = event.target;
      if (!(failed instanceof HTMLImageElement)) return;
      // A picture beside a result in the editor's fandom search, which is not on a card.
      if (failed.classList.contains("catalog-picture")) return failed.remove();
      const card = failed.closest(".fan-card");
      if (failed.classList.contains("fc-av")) takeOffTag(failed);
      else if (card && failed.classList.contains("fc-pic")) takeOffCard(failed);
      // A card that no longer shows any picture has nothing to credit.
      if (card && card.querySelector("img") === null) card.querySelector(".fc-credit")?.remove();
    },
    true,
  );
}
