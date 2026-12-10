/**
 * The pictures in a bio card's artwork window.
 *
 * A tag's picture is either one the team chose (a link in ../seed/pictures.ts, which the browser loads from
 * AniList), a licensed Wikimedia Commons image from the catalog or chosen for the bio, or an AniList cover or
 * portrait chosen for the bio. This file
 * only decides where they go on the card. mvp-card.ts calls these while it writes the card, so the live preview,
 * the public page, and the search results all show the same thing. A card with no pictures shows its color
 * scheme's foil art in the window instead, drawn here. The styles are in card-styles.ts.
 */
import { isAniListPicture, isCatalogPicture } from "../catalog/picture.ts";
import { pictureCredit, pictureOf } from "../seed/pictures.ts";
import { tagLabel, t } from "./i18n.ts";
import { isSourcedCharacter, isSourcedFandom, type CatalogPicture, type Tag } from "./mvp-types.ts";

/** The window holds at most this many pictures; a card with more shows the first ones. */
const PANES = 4;
/** The row of small portraits in the quiet layout holds at most this many. */
const STAMPS = 5;

// An upright imported picture fills its frame. Other shapes are shown whole.
// The editor rebuilds the preview as its fields change, so each picture's width over its height is kept here once
// it has loaded.
const importedRatios = new Map<string, number>();
const isUpright = (ratio: number | undefined): boolean => ratio !== undefined && ratio <= 0.9;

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
  const source = `<a href="${escape(picture.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escape(picture.credit)}</a>`;
  // Official art from AniList has no licence. It is credited like the starter pictures, linking to its own page.
  if (isAniListPicture(picture as unknown)) return t("Picture from {source}", { source });
  const licensed = picture.license ? ` · <a href="${escape(picture.license)}" target="_blank" rel="noopener noreferrer">${t("License")}</a>` : "";
  return `${source}${licensed}`;
}

function curatedCredit(): string {
  const [creditBefore, creditAfter] = t(pictureCredit.text).split("AniList");
  return `${escape(creditBefore ?? "")}<a href="${escape(pictureCredit.page)}" target="_blank" rel="noopener noreferrer">AniList</a>${escape(creditAfter ?? "")}`;
}

/** A tag's own picture for the window: the one imported with it, or else the one the team chose for its name. */
interface Shown { name: string; source: string; imported: boolean; credit: string }

function shownPicture(tag: Tag): Shown | undefined {
  const name = tagLabel(tag.name, tag.zhName);
  if (isCatalogPicture(tag.picture)) return {
    name, source: tag.picture.url, imported: true,
    credit: `${escape(name)} · ${catalogPictureCredit(tag.picture)}`,
  };
  if (isSourcedFandom(tag.id) || isSourcedCharacter(tag.id)) return undefined;
  const picture = pictureOf(tag.name);
  return picture ? { name, source: picture.image, imported: false, credit: curatedCredit() } : undefined;
}

/** The address of the picture a tag shows by default, if it has one. */
export const defaultTagPicture = (tag: Tag): string | undefined => shownPicture(tag)?.source;

const shownImage = ({ name, source, imported }: Shown): string =>
  image(imported ? `fc-pic fc-imported${isUpright(importedRatios.get(source)) ? " fc-fill" : ""}` : "fc-pic", source, name);

export const collagePrintFrame = (img: string): string =>
  `<span class="fc-print-space"><span class="fc-print-frame">${img}</span></span>`;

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
 * The card's pictures and their credits, arranged for its layout. Series pictures come first.
 *
 * - "poster": one window on top with up to four pictures.
 * - "columns": the first picture in a tall arch, and up to two small portraits side by side under it.
 * - "stacked-columns": all selected artwork in equal-size portraits down the left of a tag-heavy card.
 * - "minimal": a row of up to five small portraits, like a strip of stamps.
 * - "badge": a circular portrait at the top and up to three pictures across the bottom edge.
 * - "snapshot": the first photo beside the introduction, then the remaining prints beside favorites.
 * - "ticket": the first picture upright beside the name, and up to three small portraits in a row.
 *
 * The color scheme's foil art lies underneath, so it shows when a card has no pictures or none of them load.
 */
export function renderCardPictures(
  tags: readonly Tag[], palette: string, layout: "poster" | "columns" | "stacked-columns" | "minimal" | "badge" | "snapshot" | "ticket",
  collageUploads: readonly string[] = [], pictureHint?: string,
): { window: string; credit: string; bottomStrip?: string; collagePrints?: string[] } {
  const limit = layout === "minimal" ? STAMPS : layout === "columns" ? 3 : PANES;
  const available = tags.flatMap((tag) => shownPicture(tag) ?? []);
  const own = layout === "stacked-columns" ? available : available.slice(0, limit);
  const credits = [...new Set(own.map(({ credit }) => credit))];
  const credit = credits.length ? `<span class="fc-credit">${credits.map((text) => `<span>${text}</span>`).join("")}</span>` : "";
  const framed = (className: string, shown: readonly Shown[]): string =>
    shown.map((picture) => `<figure class="${className}">${shownImage(picture)}</figure>`).join("");
  const hint = pictureHint ? `<p class="fc-picture-hint" data-card-export-private>${escape(pictureHint)}</p>` : "";
  const frame = (count: number, panes: string, banner = false): string =>
    `<div class="fc-win${count ? " has-pics" : ""}"${count ? ` data-n="${count}"` : ""}>${editionArt(palette, banner)}${hint}${count ? `<div class="fc-panes">${panes}</div>` : ""}</div>`;
  if (layout === "minimal") {
    const stamps = framed("fc-stamp", own);
    // The slim strip of foil art is hidden while the stamps are there.
    return { window: `${stamps ? `<div class="fc-stamps">${stamps}</div>` : ""}${frame(0, "", true)}`, credit };
  }
  if (layout === "columns" || layout === "ticket" || layout === "snapshot") {
    const lead = own.slice(0, 1);
    const main = frame(lead.length, framed("fc-pane", lead));
    const others = own.slice(1);
    if (layout === "snapshot") {
      const collagePrints = others.map(picture => `<figure class="fc-collage-print">${collagePrintFrame(shownImage(picture))}</figure>`);
      // The first available photo goes beside the introduction, even for an upload-only card.
      const first = lead.length ? main : collageUploads[0] ?? main;
      collagePrints.push(...(lead.length ? collageUploads : collageUploads.slice(1)));
      return { window: `<div class="fc-snap">${first}</div>`, collagePrints, credit };
    }
    const wrapper = layout === "columns" ? "fc-side" : "fc-side fc-stub";
    const strip = others.length ? `<div class="fc-minis">${framed("fc-mini", others)}</div>` : "";
    return { window: `<div class="${wrapper}">${main}${strip}</div>`, credit };
  }
  if (layout === "stacked-columns") {
    const portraits = framed("fc-mini", own);
    return {
      window: `<div class="fc-side fc-side-stack">${portraits ? `<div class="fc-minis">${portraits}</div>` : ""}${frame(0, "")}</div>`,
      credit,
    };
  }
  if (layout === "badge") {
    const tiles = framed("fc-badge-tile", own.slice(1));
    return {
      window: frame(Math.min(own.length, 1), framed("fc-pane", own.slice(0, 1))),
      bottomStrip: tiles ? `<div class="fc-badge-strip">${tiles}</div>` : "",
      credit,
    };
  }
  return { window: frame(own.length, framed("fc-pane", own)), credit };
}

/** Once an imported picture loads, size it for the frame. */
function fitImportedPicture(loaded: HTMLImageElement): void {
  if (!loaded.classList.contains("fc-imported") || !loaded.naturalWidth || !loaded.naturalHeight) return;
  const ratio = loaded.naturalWidth / loaded.naturalHeight;
  const source = loaded.getAttribute("src");
  if (source) importedRatios.set(source, ratio);
  loaded.classList.toggle("fc-fill", isUpright(ratio));
}

/** The adjacent sheet can use the full width once its last print disappears. */
export function removeCollagePrint(print: Element): void {
  const rail = print.parentElement;
  print.remove();
  if (rail?.classList.contains("fc-collage-photos") && !rail.childElementCount) rail.remove();
}

/** Keep the first surviving photo beside the introduction when linked art disappears. */
export function promoteCollageUpload(card: Element): void {
  const frame = card.querySelector(".fc-snap > .fc-win:not(.has-pics)");
  const upload = card.querySelector(".fc-collage-photos > .fc-personal-picture");
  if (frame && upload) {
    removeCollagePrint(upload);
    frame.replaceWith(upload);
  }
}

/** Takes one of the window's pictures off its card. The pictures that are left close ranks. */
function takeOffCard(picture: HTMLImageElement): void {
  const print = picture.closest(".fc-collage-print");
  if (print) return removeCollagePrint(print);
  const frame = picture.closest(".fc-win");
  if (frame?.closest(".fc-snap")) {
    const nextPrint = frame.closest(".fan-card")?.querySelector(".fc-collage-print");
    const nextImage = nextPrint?.querySelector("img");
    if (nextPrint && nextImage) {
      picture.replaceWith(nextImage);
      return removeCollagePrint(nextPrint);
    }
  }
  const small = picture.closest(".fc-mini, .fc-stamp, .fc-badge-tile");
  // When the lead portrait fails, promote the next small picture from the same group.
  const next = small ? null : frame?.parentElement?.querySelector(".fc-mini, .fc-badge-tile") ?? null;
  const stepping = next?.querySelector("img") ?? null;
  if (small || (next && stepping)) {
    const leaving = small ?? next!;
    const row = leaving.parentElement;
    if (stepping) picture.replaceWith(stepping);
    leaving.remove();
    if (row && row.childElementCount === 0) row.remove();
    else row?.setAttribute("data-n", String(row.childElementCount));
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
  root.querySelectorAll<HTMLImageElement>(".fc-pic.fc-imported").forEach(fitImportedPicture);

  root.addEventListener(
    "error",
    (event) => {
      const failed = event.target;
      if (!(failed instanceof HTMLImageElement)) return;
      // The editor shows picture thumbnails in catalog and Commons search results.
      if (failed.classList.contains("catalog-picture")) return failed.remove();
      const card = failed.closest(".fan-card");
      if (card && failed.classList.contains("fc-pic")) takeOffCard(failed);
      // Uploaded pictures keep their own captions; they do not need the catalog artwork's credit line.
      if (card && card.querySelector(".fc-pic") === null) {
        card.querySelector(".fc-credit")?.remove();
        promoteCollageUpload(card);
      }
    },
    true,
  );
}
