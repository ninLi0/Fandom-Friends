/** The same bio card is used in the live preview, public page, and discovery results. */
import { interestsGroup } from "../seed/offered.ts";
import type { Card, CardTag } from "./api.ts";
import { renderCard } from "./mvp-card.ts";
import { isSourcedCharacter, isSourcedFandom, type Catalog } from "./mvp-types.ts";

export interface CardTagGroup {
  key: "fandom" | "character" | "pairing" | "interest";
  title: string;
  tags: CardTag[];
}

/** Classify the alpha's tag hierarchy without keeping a second catalog in the browser. */
export function groupCardTags(tags: readonly CardTag[]): CardTagGroup[] {
  const groups: CardTagGroup[] = [
    { key: "fandom", title: "My fandoms", tags: [] },
    { key: "character", title: "Favorite characters", tags: [] },
    { key: "pairing", title: "Pairings I love", tags: [] },
    { key: "interest", title: "Let’s connect over", tags: [] },
  ];

  for (const tag of tags) {
    // This root organizes interests; it is not itself a fan's interest.
    const isImportedCharacter = isSourcedCharacter(tag.tag);
    if (tag.name === interestsGroup && !isSourcedFandom(tag.tag) && !isImportedCharacter) continue;
    const category = isImportedCharacter ? "character" : tag.under.some((parent) => parent.name === interestsGroup)
      ? "interest"
      : tag.under.length === 0
        ? "fandom"
        : tag.under.filter((parent) => parent.direct).length > 1
          ? "pairing"
          : "character";
    groups.find((group) => group.key === category)!.tags.push(tag);
  }

  return groups.filter((group) => group.tags.length > 0);
}

/** Render the same foil card in the editor, public page, and search. */
export function drawCard(card: Card, handle?: string, options: { open?: boolean } = {}): HTMLElement {
  const groups = groupCardTags(card.tags);
  const catalog: Catalog = {
    // The names of the tags each one lies directly under tell the card whose pictures a pairing shows.
    tags: groups.flatMap((group) => group.tags.map((tag) => ({
      id: tag.tag, name: tag.name, category: group.key, aliases: [], picture: tag.picture,
      parents: tag.under.filter((parent) => parent.direct).map((parent) => parent.name),
    }))),
    templates: [], fonts: [], palettes: [],
  };
  const wrapper = document.createElement("div");
  wrapper.innerHTML = renderCard({
    // A bio saved before display names existed has none; other people then see its handle, not the editor's prompt.
    displayName: card.displayName || (handle ? `@${handle}` : ""), note: card.note, handle,
    // Only discovery knows this person is open to new friends; a public bio does not.
    listed: options.open === true,
    tagIds: card.tags.map((tag) => tag.tag),
    starredTagIds: card.tags.filter(tag => tag.favorite).map(tag => tag.tag),
    boundaries: card.boundaries,
    pictures: card.pictures,
    look: { template: card.look.template ?? "", layout: card.look.layout ?? "poster", font: card.look.font ?? "Sans", palette: card.look.palette ?? "Ocean" },
  }, catalog);
  return wrapper.firstElementChild as HTMLElement;
}
