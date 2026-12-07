import { cardTagLabel, type Catalog, type Draft } from "./mvp-types.ts";

type ExportDraft = Pick<Draft, "displayName" | "note" | "tagIds"> & { starredTagIds?: readonly string[]; boundaries?: readonly string[] };
const groups = [
  ["fandom", "My fandoms"],
  ["character", "Favorite characters"],
  ["pairing", "Pairings I love"],
  ["interest", "Let’s connect over"],
] as const;

/** Only the current bio's public introduction, never account settings or contact methods. */
export function cardAsText(draft: ExportDraft, catalog: Pick<Catalog, "tags">): string {
  const selected = new Set(draft.tagIds);
  const starred = new Set(draft.starredTagIds ?? []);
  const sections = [draft.displayName.trim() || "My fandom bio", draft.note.trim()];
  let hasStars = false;
  for (const [category, label] of groups) {
    const tags = catalog.tags.filter(tag => selected.has(tag.id) && tag.category === category)
      .sort((a, b) => Number(starred.has(b.id)) - Number(starred.has(a.id)));
    if (!tags.length) continue;
    sections.push(label + ": " + tags.map(tag => {
      const name = cardTagLabel(tag);
      if (!starred.has(tag.id)) return name;
      hasStars = true;
      return "★ " + name;
    }).join(", "));
  }
  if (hasStars) sections.push("★ = starred favorite");
  if (draft.boundaries?.length) sections.push("Do Not Interact: " + draft.boundaries.join(", "));
  return sections.filter(Boolean).join("\n\n");
}

/** A filename, independent of a private saved-bio name and safe on common filesystems. */
export function cardExportFilename(displayName: string): string {
  const name = displayName.normalize("NFKC").replace(/[\p{Cc}<>:"/\\|?*]/gu, "-").replace(/\s+/gu, " ").trim().replace(/[. ]+$/u, "").slice(0, 70);
  return `${name || "Fandom Friends"}-bio.png`;
}
