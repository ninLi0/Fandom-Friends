import type { CatalogPicture } from "./wikidata.ts";

function isHttpsAt(value: unknown, hostname: string, path: RegExp): boolean {
  if (typeof value !== "string" || value.length > 2_048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === hostname && !url.port &&
      !url.username && !url.password && path.test(url.pathname);
  } catch {
    return false;
  }
}

/** Only licensed Wikimedia Commons images are imported. */
export function isCatalogPicture(value: unknown): value is CatalogPicture {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const picture = value as Record<string, unknown>;
  return Object.keys(picture).every((key) => ["url", "sourceUrl", "credit", "license"].includes(key)) &&
    (isHttpsAt(picture.url, "upload.wikimedia.org", /^\/wikipedia\/commons\//u) ||
      isHttpsAt(picture.url, "thumb.wikimedia.org", /^\/wikipedia\/commons\/thumb\//u)) &&
    isHttpsAt(picture.sourceUrl, "commons.wikimedia.org", /^\/wiki\/File(?::|%3A)/iu) &&
    typeof picture.credit === "string" && picture.credit.trim().length > 0 && picture.credit.length <= 1_000 &&
    (picture.license === undefined || isHttpsAt(picture.license, "creativecommons.org", /^\/(?:licenses|publicdomain)\//u));
}
