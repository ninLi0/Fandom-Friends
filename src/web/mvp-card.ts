/** Card markup retained from local MVP commit 89c72bf. */
import { customCardPalette, normalizeColor, paletteColor } from '../client/color.ts';
import { renderCardPictures } from './card-pictures.ts';
import type { Catalog, Draft, Look, PublicCard } from './mvp-types.ts';
import { maxBioPictures } from '../pictures.ts';
import { personalPicture } from './personal-picture.ts';

export const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const e = escapeHtml;
const icon = (path: string): string => `<svg class="fc-ico" viewBox="0 0 20 20" aria-hidden="true"><path d="${path}"/></svg>`;
const sparkle = 'M10 0Q10 10 20 10Q10 10 10 20Q10 10 0 10Q10 10 10 0Z';
const heart = 'M10 17.5S2 12.6 2 7.2A4.2 4.2 0 0 1 10 5.3 4.2 4.2 0 0 1 18 7.2C18 12.6 10 17.5 10 17.5z';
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
export function renderCard(card: Pick<PublicCard, 'displayName' | 'note' | 'tagIds' | 'starredTagIds' | 'boundaries' | 'pictures' | 'look'> & { handle?: string | null; listed?: boolean; artwork?: Draft['artwork'] }, catalog: Catalog, example = false): string {
  void example;
  const favorites = new Set(card.starredTagIds ?? []);
  const tagsIn = (key: string) => catalog.tags.filter((tag) => tag.category === key && card.tagIds.includes(tag.id))
    .sort((a, b) => Number(favorites.has(b.id)) - Number(favorites.has(a.id)));
  const personal = new Map((card.pictures ?? [])
    .filter(picture => favorites.has(picture.tag) && card.tagIds.includes(picture.tag))
    .slice(0, maxBioPictures).map(picture => [picture.tag, picture]));
  // Default to fandom/character art until picture-bearing tags are starred. Interests keep their own uploads.
  const pictureTags = groups.filter(({ key }) => key !== 'interest').flatMap(({ key }) => tagsIn(key));
  const starred = pictureTags.filter(({ id }) => favorites.has(id));
  const chosen = starred.length ? starred : pictureTags.filter(({ category }) => category === 'fandom' || category === 'character');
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
  const quiet = arrangement === 'minimal';
  const side = arrangement === 'columns';
  // With the window on top, a short list of fandoms and one of pairings share a row.
  const fits = (key: string) => { const names = tagsIn(key).map((tag) => tag.name); return names.length > 0 && names.length <= 2 && names.join('').length <= 12; };
  const two = !quiet && !side && fits('fandom') && fits('pairing');
  const separator = (index: number, count: number) => quiet && index < count - 1 ? ', ' : '';
  const favoriteMarker = quiet
    ? '<span class="fc-favorite-label">Current favorite, </span>'
    : '<span class="fc-star" aria-label="Current favorite">★</span>';
  const sections = groups.map(({ key, label, mark }) => {
    const tags = tagsIn(key);
    return tags.length ? `<section class="fc-row" data-group="${key}"><h3 class="fc-label">${icon(mark)}${label}</h3><div class="fc-chips">${tags.map((tag, index) => {
      const favorite = favorites.has(tag.id);
      return `<span class="fc-tag${favorite ? ' starred' : ''}">${favorite ? favoriteMarker : ''}${e(tag.name)}</span>${separator(index, tags.length)}${favorite ? personalPicture(personal.get(tag.id), tag.name) : ''}`;
    }).join('')}</div></section>` : '';
  }).join('');
  const name = card.displayName || 'Your name here';
  const handle = card.handle ? String(card.handle) : '';
  // Line breaks are kept; a run of blank lines counts as one.
  const note = String(card.note ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const penned = note ? `<p class="fc-note">${e(note)}</p>` : '';
  // A snapshot carries a short note as the caption written under its photo. A long one stays under the name.
  const caption = arrangement === 'snapshot' && [...note].length <= 64 && !note.includes('\n') ? e(note) : '';
  // A ticket prints the note across its full width, under the picture and the name.
  const below = arrangement === 'ticket' ? penned : '';
  const pictures = renderCardPictures(pictured, edition, arrangement, caption);
  const boundaries = card.boundaries?.length ? `<section class="fc-row fc-boundaries"><h3 class="fc-label">Do Not Interact</h3><ul>${card.boundaries.map((label, index, labels) =>
    `<li class="fc-tag">${e(label)}${separator(index, labels.length)}</li>`
  ).join('')}</ul></section>` : '';
  return `<article class="fan-card" data-bio-card data-layout="${e(layout)}" data-font="${e(card.look.font)}" data-palette="${e(edition)}"${customStyle} aria-label="${e(card.displayName || 'Your')} bio card"><div class="fc-face"><div class="fc-paper" data-card-content>
    <div class="fc-top"><span>Fandom Friends</span></div>
    ${pictures.window}
    <div class="fc-head" data-card-identity><h2 class="fc-name" style="--fc-ns:${nameSize(name)}"><span>${e(name)}</span>${icon(sparkle)}</h2>
      ${handle && name !== `@${handle}` ? `<p class="fc-handle">@${e(handle)}</p>` : ''}
      ${card.listed ? `<span class="fc-open">${icon(heart)}open to new friends</span>` : ''}
      ${caption || below ? '' : penned}</div>${below}
    <div class="fc-attrs${two ? ' fc-two' : ''}">${sections || '<p class="fc-empty">A favorite character. A niche pairing.<br>Add some tags and make yourself at home.</p>'}${boundaries}</div>
    ${handle || pictures.credit ? `<div class="fc-foot">${handle ? `${arrangement === 'ticket' ? barcode(`/u/${handle}`) : ''}<span class="fc-url">/u/${e(handle)}</span>` : ''}${pictures.credit}</div>` : ''}
  </div><div class="fc-foil" aria-hidden="true"></div></div></article>`;
}

export function effectiveLook(draft: { templateId: string; font: string | null; palette: string | null }, catalog: Catalog): Look {
  const template = catalog.templates.find((item) => item.id === draft.templateId) ?? catalog.templates[0]!;
  return { template: template.id, layout: template.layout, font: draft.font ?? template.font, palette: draft.palette ?? template.palette };
}
