/** The same bio card is used in the live preview, public page, and discovery results. */
import { interestsGroup } from "../seed/offered.ts";
import type { Card, CardTag } from "./api.ts";
import { renderCard } from "./mvp-card.ts";
import { isSourcedCharacter, isSourcedFandom, isSourcedPairing, type Catalog } from "./mvp-types.ts";

export interface CardTagGroup {
  key: "fandom" | "character" | "pairing" | "interest";
  title: string;
  tags: CardTag[];
}

/**
 * A tag's group, the same rule as `kind()` in src/moderation/vocabulary.ts. An imported tag's source says what it is.
 * Otherwise a tag under Interests is an interest, a tag under nothing is a fandom, and a tag under two or more tags is
 * a pairing only when they are not all fandoms; a character under several fandoms stays a character. A direct parent
 * is not a fandom when it is an imported character or pairing, or when something lies above it, which shows as a
 * broader tag that is not direct.
 */
export function cardTagGroup(tag: Pick<CardTag, "tag" | "under">): CardTagGroup["key"] {
  if (isSourcedCharacter(tag.tag)) return "character";
  if (isSourcedPairing(tag.tag)) return "pairing";
  if (isSourcedFandom(tag.tag)) return "fandom";
  if (tag.under.some((parent) => parent.name === interestsGroup)) return "interest";
  const direct = tag.under.filter((parent) => parent.direct);
  if (direct.length === 0) return "fandom";
  const underCharacters = tag.under.some((parent) => !parent.direct) ||
    direct.some((parent) => isSourcedCharacter(parent.tag) || isSourcedPairing(parent.tag));
  return direct.length > 1 && underCharacters ? "pairing" : "character";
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
    if (tag.name === interestsGroup && !isSourcedFandom(tag.tag) && !isSourcedCharacter(tag.tag)) continue;
    groups.find((group) => group.key === cardTagGroup(tag))!.tags.push(tag);
  }

  return groups.filter((group) => group.tags.length > 0);
}

/** Render the same foil card in the editor, public page, and search. */
export function drawCard(card: Card, handle?: string): HTMLElement {
  const groups = groupCardTags(card.tags);
  const catalog: Catalog = {
    tags: groups.flatMap((group) => group.tags.map((tag) => ({
      id: tag.tag, name: tag.name, zhName: tag.zhName, category: group.key, aliases: [], picture: tag.artwork?.picture ?? tag.picture,
      parents: tag.under.filter((parent) => parent.direct).map((parent) => parent.name),
    }))),
    templates: [], fonts: [], palettes: [],
  };
  const wrapper = document.createElement("div");
  wrapper.innerHTML = renderCard({
    // A bio saved before display names existed has none; other people then see its handle, not the editor's prompt.
    displayName: card.displayName || (handle ? `@${handle}` : ""), note: card.note, handle,
    tagIds: card.tags.map((tag) => tag.tag),
    starredTagIds: card.tags.filter(tag => tag.favorite).map(tag => tag.tag),
    boundaries: card.boundaries,
    pictures: card.pictures,
    // The artwork the owner chose leads the picture window, as in the editor's preview.
    artwork: new Map(card.tags.flatMap((tag) => tag.artwork ? [[tag.tag, tag.artwork] as const] : [])),
    look: { template: card.look.template ?? "", layout: card.look.layout ?? "poster", font: card.look.font ?? "Sans", palette: card.look.palette ?? "Ocean" },
  }, catalog);
  return wrapper.firstElementChild as HTMLElement;
}
