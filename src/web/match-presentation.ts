import type { Card } from "./api.ts";

/** Explain the server's overlap using names already included on the public card. */
export function matchReasons(candidate: { card: Card; exactTags: readonly string[]; inferredSeries: readonly string[] }): string[] {
  const names = new Map<string, string>(candidate.card.tags.flatMap((tag) =>
    [tag, ...tag.under].map(({ tag, name }) => [tag, name] as const),
  ));
  const describe = (ids: readonly string[], label: string) => {
    const known = ids.map((id) => names.get(id)).filter((name): name is string => name !== undefined);
    if (!ids.length) return [];
    // An older card may still use a synonym's identity. Never invent a shared interest.
    return [known.length === ids.length ? `${label}: ${known.join(", ")}` : `${ids.length} ${label.toLowerCase()}`];
  };
  return [
    ...describe(candidate.exactTags, "Shared tags"),
    ...describe(candidate.inferredSeries, "Shared fandoms through your tags"),
  ];
}

export function introMessage({ handle, card }: { handle: string; card: Card }): string {
  const name = card.displayName.trim() || `@${handle}`;
  return `Hi ${name}! We matched on Fandom Friends. I’d love to get to know you—what fandom have you been most into lately?`;
}
