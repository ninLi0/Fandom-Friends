/** Card markup retained from local MVP commit 89c72bf. */
import { customCardPalette } from '../client/color.ts';
import { renderCardPictures } from './card-pictures.ts';
import type { Catalog, Draft, Look, PublicCard } from './mvp-types.ts';

export const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const e = escapeHtml;
const groups = [
  { key: 'fandom', label: 'My fandoms' },
  { key: 'character', label: 'Favorite characters' },
  { key: 'pairing', label: 'Pairings I love' },
  { key: 'interest', label: 'Let’s connect over' },
] as const;

export function renderCard(card: Pick<PublicCard, 'displayName' | 'note' | 'tagIds' | 'favoriteTagIds' | 'look'> & { handle?: string | null; listed?: boolean; artwork?: Draft['artwork'] }, catalog: Catalog, example = false): string {
  const palette = customCardPalette(card.look.palette);
  const customStyle = palette
    ? ` data-custom-color style="${Object.entries(palette).map(([name, value]) => `--card-${name}: ${value}`).join('; ')}"`
    : '';
  const tagsIn = (key: string) => catalog.tags.filter((tag) => tag.category === key && card.tagIds.includes(tag.id));
  const favorites = new Set(card.favoriteTagIds);
  // The favorited tags in the same order they appear on the card.
  const picturedTags = groups.filter(({ key }) => key !== 'interest')
    .flatMap(({ key }) => tagsIn(key).filter(({ id }) => favorites.has(id)))
    .map((tag) => {
      const artwork = card.artwork?.get(tag.id);
      return artwork ? { ...tag, picture: artwork.picture } : tag;
    });
  const pictures = renderCardPictures(picturedTags);
  const sections = groups.map(({ key, label }) => {
    const tags = tagsIn(key);
    const names = tags.map(({ name }) => `<span class="card-tag">${e(name)}</span>`).join('');
    return names ? `<section class="card-tag-group"><h3 class="card-group-label">${label}</h3><div class="card-tag-list">${names}</div></section>` : '';
  }).join('');
  return `<article class="card bio-card" data-layout="${e(card.look.layout)}" data-font="${e(card.look.font)}" data-palette="${e(card.look.palette)}"${customStyle} aria-label="${e(card.displayName || 'Your')} bio card">
    <div class="card-identity"><h2 class="card-name">${e(card.displayName || 'Your name here')}</h2></div>
    ${card.note ? `<p class="card-note">${e(card.note)}</p>` : ''}
    ${pictures.row}
    <div class="card-divider"></div><div class="card-tags">${sections || '<p class="card-empty">A favorite character. A niche pairing.<br>Add some tags and make yourself at home.</p>'}</div>
    ${pictures.credit}
  </article>`;
}

export function effectiveLook(draft: { templateId: string; font: string | null; palette: string | null }, catalog: Catalog): Look {
  const template = catalog.templates.find((item) => item.id === draft.templateId) ?? catalog.templates[0]!;
  return { template: template.id, layout: template.layout, font: draft.font ?? template.font, palette: draft.palette ?? template.palette };
}
