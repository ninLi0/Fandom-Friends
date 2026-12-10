import type { Card } from "./api.ts";
import { getLanguage, t, tagLabel } from "./i18n.ts";

/**
 * The two headings of the match list, and the label of the link at the top of Match that jumps to it.
 * The link repeats whichever heading comes first, and there is no link without a match.
 */
export function matchListLabels({ total, fresh, unseen }: { total: number; fresh: number; unseen: boolean }) {
  const newHeading = unseen ? t("New matches ({count})", { count: fresh }) : t("New this visit ({count})", { count: fresh });
  const matchesTitle = fresh ? t("Earlier matches ({count})", { count: total - fresh }) : t("Your matches ({count})", { count: total });
  return { newHeading, matchesTitle, jump: total ? (fresh ? newHeading : matchesTitle) : undefined };
}

/** Explain the server's overlap using names already included on the public card. */
export function matchReasons(candidate: { card: Card; exactTags: readonly string[]; inferredSeries: readonly string[] }): string[] {
  const names = new Map<string, string>(candidate.card.tags.flatMap((tag) =>
    [tag, ...tag.under].map(({ tag, name, zhName }) => [tag, tagLabel(name, zhName)] as const),
  ));
  const describe = (ids: readonly string[], label: string, chinese: string) => {
    const known = ids.map((id) => names.get(id)).filter((name): name is string => name !== undefined);
    if (!ids.length) return [];
    if (getLanguage() === "zh-Hans") return [known.length === ids.length ? `${chinese}：${known.join("、")}` : `${chinese}（${ids.length}）`];
    // An older card may still use a synonym's identity. Never invent a shared interest.
    return [known.length === ids.length ? `${label}: ${known.join(", ")}` : `${ids.length} ${label.toLowerCase()}`];
  };
  return [
    ...describe(candidate.exactTags, "Shared tags", "共同标签"),
    ...describe(candidate.inferredSeries, "Shared fandoms through your tags", "标签关联的共同作品"),
  ];
}

export function introMessage({ handle, card }: { handle: string; card: Card }): string {
  const name = card.displayName.trim() || `@${handle}`;
  if (getLanguage() === "zh-Hans") return `你好，${name}！我们在 Fandom Friends 上匹配到了。很高兴认识你！你最近最喜欢哪部作品？`;
  return `Hi ${name}! We matched on Fandom Friends. I’d love to get to know you—what fandom have you been most into lately?`;
}
