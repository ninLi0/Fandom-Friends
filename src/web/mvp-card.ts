import { listSeparator, t } from "./i18n.ts";
/** Card markup retained from local MVP commit 89c72bf. */
import { customCardPalette, normalizeColor, paletteColor } from '../client/color.ts';
import { renderCardPictures } from './card-pictures.ts';
import { cardTagLabel, type Catalog, type Draft, type Look, type PublicCard } from './mvp-types.ts';
import { maxBioPictures } from '../pictures.ts';
import { personalPicture } from './personal-picture.ts';

export const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const e = escapeHtml;
const icon = (path: string): string => `<svg class="fc-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg>`;
const sparkle = 'M10 0Q10 10 20 10Q10 10 10 20Q10 10 0 10Q10 10 10 0Z';
const heart = 'M10 17.5S2 12.6 2 7.2A4.2 4.2 0 0 1 10 5.3 4.2 4.2 0 0 1 18 7.2C18 12.6 10 17.5 10 17.5z';
const ban = 'M5 3.5 10 8.5 15 3.5 16.5 5 11.5 10 16.5 15 15 16.5 10 11.5 5 16.5 3.5 15 8.5 10 3.5 5Z';
const groups = [
  { key: 'fandom', label: 'My fandoms', mark: sparkle },
  { key: 'character', label: 'Favorite characters', mark: 'M10 1l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 14.6l-5.4 2.9 1.2-6L1.3 7.3l6.1-.7z' },
  { key: 'pairing', label: 'Pairings I love', mark: heart },
  { key: 'interest', label: 'Let’s connect over', mark: 'M3 14.5V17h2.5L15.8 6.7l-2.5-2.5zM14.4 3.1l2.5 2.5 1-1a1 1 0 0 0 0-1.4l-1.1-1.1a1 1 0 0 0-1.4 0z' },
] as const;

/** The named color schemes. Each has its own paper and foil in card-styles.ts and its own emblem in card-pictures.ts. */
const editions = ['Ocean', 'Sunset', 'Forest', 'Parchment', 'Midnight', 'Sakura'];
/** The edition a saved color stands for: one named outright, or the one whose swatch the person picked. */
const editionOf = (palette: string): string | undefined => {
  const color = normalizeColor(palette);
  return editions.find((name) => name === palette || (color !== null && paletteColor(name) === color));
};

/** How each layout name arranges the card. Older saved bios carry the older names; any other name is a poster. */
const arrangements: Record<string, 'columns' | 'minimal' | 'badge' | 'snapshot' | 'ticket'> = {
  columns: 'columns', 'Two columns': 'columns', minimal: 'minimal', Spotlight: 'minimal', badge: 'badge', snapshot: 'snapshot', ticket: 'ticket',
};
const longTagListThreshold = 10;

/** The ticket's barcode: bars whose widths come from the letters of the card's address. Decoration, not a code a scanner reads. */
const barcode = (text: string): string => {
  let x = 0;
  const bars = [...text].flatMap((letter) => {
    const code = letter.codePointAt(0)!;
    return [0, 2, 4].map((shift) => {
      const width = 1 + ((code >> shift) & 1), bar = `<rect x="${x}" width="${width}" height="10"/>`;
      x += width + 1 + ((code >> (shift + 1)) & 1);
      return bar;
    });
  });
  return `<svg class="fc-bars" viewBox="0 0 ${x - 1} 10" preserveAspectRatio="none" aria-hidden="true">${bars.join('')}</svg>`;
};

/** A long name is set smaller, so sixty characters still sit on the card. */
const nameSize = (name: string): string => {
  const n = [...name].length;
  return `${n <= 11 ? 2.1 : n <= 14 ? 1.8 : n <= 18 ? 1.55 : n <= 28 ? 1.3 : 1.1}em`;
};

/**
 * The card, as markup. Styled by card-styles.ts: a foil border, a window of the card's pictures (or its color
 * scheme's foil art), the name, the note in pen, and the tags in their four groups. Its color scheme is a named
 * edition or a color the person picked (../client/color.ts works out readable shades of it).
 */
export function renderCard(card: Pick<PublicCard, 'displayName' | 'note' | 'tagIds' | 'starredTagIds' | 'boundaries' | 'pictures' | 'look'> & { handle?: string | null; artwork?: Draft['artwork'] }, catalog: Catalog, pictureHint?: string): string {
  const favorites = new Set(card.starredTagIds ?? []);
  const selectedIds = new Set(card.tagIds);
  const selectedTags = catalog.tags.filter(tag => selectedIds.has(tag.id));
  const tagsIn = (key: string) => selectedTags.filter(tag => tag.category === key)
    .sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
  // A picture belongs to its tag, starred or not; a star only marks a current favorite.
  const personal = new Map((card.pictures ?? [])
    .filter(picture => selectedIds.has(picture.tag))
    .slice(0, maxBioPictures).map(picture => [picture.tag, picture]));
  // The window leads with the artwork the person chose for a tag, then shows the other fandom and character art.
  const pictureTags = groups.filter(({ key }) => key !== 'interest').flatMap(({ key }) => tagsIn(key));
  const picked = pictureTags.filter(({ id }) => card.artwork?.has(id));
  const chosen = [...picked, ...pictureTags.filter(tag => !card.artwork?.has(tag.id) && (tag.category === 'fandom' || tag.category === 'character'))];
  const pictured = chosen.map((tag) => {
    const artwork = card.artwork?.get(tag.id);
    return artwork ? { ...tag, picture: artwork.picture } : tag;
  });
  const { layout, palette } = card.look;
  // Any other color the person picked makes a custom edition: the card mixes its paper, ink and foil from it.
  const custom = editionOf(palette) ? null : customCardPalette(palette);
  const edition = editionOf(palette) ?? (custom ? 'Custom' : 'Ocean');
  const customStyle = custom ? ` data-custom-color style="${Object.entries(custom).map(([name, value]) => `--card-${name}: ${value}`).join('; ')}"` : '';
  const arrangement = Object.hasOwn(arrangements, layout) ? arrangements[layout]! : 'poster';
  const inlineTagStyle = { columns: 'bold', ticket: 'bold', snapshot: 'underline', minimal: 'highlight', badge: '', poster: '' }[arrangement];
  const quiet = arrangement === 'minimal';
  const baseline = quiet ? '<span class="fc-baseline" aria-hidden="true"></span>' : '';
  const separator = (index: number, count: number) => inlineTagStyle && index < count - 1 ? listSeparator() : '';
  const favoriteMarker = inlineTagStyle
    ? `<span class="fc-favorite-label">${t("Current favorite,")} </span>`
    : `<span class="fc-star" aria-label="${t("Current favorite")}">★</span>`;
  const pictureLayout = arrangement === 'columns' && selectedTags.length >= longTagListThreshold ? 'stacked-columns' : arrangement;
  const collage = arrangement === 'snapshot';
  const collageUploads: string[] = [];
  const rows = groups.map(({ key, label, mark }) => {
    const tags = tagsIn(key);
    if (!tags.length) return '';
    const content: string[] = [];
    let chips = '';
    for (const [index, tag] of tags.entries()) {
      const favorite = favorites.has(tag.id);
      const tagLabel = cardTagLabel(tag);
      const picture = personalPicture(personal.get(tag.id), tagLabel, collage);
      chips += `<span class="fc-tag${favorite ? ' starred' : ''}">${favorite ? favoriteMarker : ''}${e(tagLabel)}</span>`;
      if (!picture || quiet || collage) chips += separator(index, tags.length);
      if (collage && picture) collageUploads.push(picture);
      else if (inlineTagStyle && picture) {
        content.push(`<div class="fc-chips">${baseline}${chips}</div>`, picture);
        chips = '';
      } else chips += picture;
    }
    if (chips) content.push(`<div class="fc-chips">${baseline}${chips}</div>`);
    return `<section class="fc-row" data-group="${key}"><h3 class="fc-label">${baseline}${icon(mark)}${t(label)}</h3>${content.join('')}</section>`;
  });
  const sections = rows.join('');
  const pictures = renderCardPictures(pictured, edition, pictureLayout, collageUploads, pictureHint);
  const name = card.displayName || t('Your name here');
  const handle = card.handle ? String(card.handle) : '';
  const handleLabel = handle && name !== `@${handle}` ? `<span class="fc-handle">@${e(handle)}</span>` : '';
  // Line breaks are kept; a run of blank lines counts as one.
  const note = String(card.note ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const penned = note ? `<p class="fc-note">${baseline}${e(note)}</p>` : '';
  // The ticket prints the note below both the photo and identity.
  const below = arrangement === 'ticket' ? penned : '';
  const ticketBarcode = arrangement === 'ticket' && handle ? barcode(`/u/${handle}`) : '';
  const boundaries = card.boundaries?.length ? `<section class="fc-row fc-boundaries"><h3 class="fc-label">${baseline}${icon(ban)}${t("Do Not Interact")}</h3><ul>${card.boundaries.map((label, index, labels) =>
    `<li class="fc-tag">${index === 0 ? baseline : ''}${e(label)}${separator(index, labels.length)}</li>`
  ).join('')}</ul></section>` : '';
  const emptyCopy = t("A favorite character. A niche pairing.\nAdd some tags and make yourself at home.");
  const empty = `<p class="fc-empty">${baseline}${e(emptyCopy).replace("\n", "<br>")}</p>`;
  let attributes = (sections || empty) + boundaries;
  if (collage) {
    const [fandomRow, characterRow] = rows;
    const longFavorites = fandomRow && characterRow && selectedTags.filter(tag =>
      tag.category === 'fandom' || tag.category === 'character').length >= longTagListThreshold;
    // CSS splits these groups when exactly one photo remains beside the sheet.
    const contents = longFavorites ? fandomRow + `<div class="fc-other-favorites">${rows.slice(1).join('')}</div>` : sections;
    const sheet = contents ? `<div class="fc-favorites-sheet"${longFavorites ? ' data-long-favorites' : ''}>${contents}</div>` : empty;
    const photos = pictures.collagePrints?.join('');
    attributes = `<div class="fc-collage-pair">${sheet}${photos ? `<div class="fc-collage-photos">${photos}</div>` : ''}</div>${boundaries}`;
  }
  return `<article class="fan-card" data-bio-card data-layout="${e(layout)}" data-font="${e(card.look.font)}" data-palette="${e(edition)}"${customStyle} aria-label="${e(t("{name} bio card", { name: card.displayName || t("Your") }))}"><div class="fc-face"><div class="fc-paper" data-card-content>
    ${pictures.window}
    <div class="fc-head" data-card-identity><h2 class="fc-name" style="--fc-ns:${nameSize(name)}"><span>${e(name)}</span></h2>
      ${handleLabel ? `<div class="fc-byline">${handleLabel}</div>` : ''}
      ${below || quiet ? '' : penned}</div>${below}
    <div class="fc-attrs"${inlineTagStyle ? ` data-inline-tags="${inlineTagStyle}"` : ''}>${quiet ? penned : ''}${attributes}</div>
    ${ticketBarcode || pictures.credit ? `<div class="fc-foot">${ticketBarcode}${pictures.credit}</div>` : ''}
    ${pictures.bottomStrip ?? ''}
  </div><div class="fc-foil" aria-hidden="true"></div></div></article>`;
}

export function effectiveLook(draft: { templateId: string; font: string | null; palette: string | null }, catalog: Catalog): Look {
  const template = catalog.templates.find((item) => item.id === draft.templateId) ?? catalog.templates[0]!;
  return { template: template.id, layout: template.layout, font: draft.font ?? template.font, palette: draft.palette ?? template.palette };
}
