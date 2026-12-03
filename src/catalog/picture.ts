import { commonsFileTitle, type CatalogPicture } from "./commons.ts";

export type CatalogArtwork = { title: string; picture: CatalogPicture };
/** A picture search result: the artwork, and for AniList what the picture shows, such as "Frieren (anime)". */
export type PictureChoice = CatalogArtwork & { label?: string };

/** Where the picture picker searches. Wikimedia Commons is the default. */
export type PictureSource = "anilist" | "commons";

export function isPictureSource(value: unknown): value is PictureSource {
  return value === "anilist" || value === "commons";
}

export function isCommonsFileTitle(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("File:") && commonsFileTitle(value.slice(5)) === value;
}

/** An AniList entry is named by its kind and id, such as `AniList:anime/154587` or `AniList:character/176754`. */
const aniListTitle = /^AniList:(anime|manga|character)\/([1-9]\d{0,9})$/u;
/** The pages on anilist.co that an AniList title names, with or without the name AniList adds after the id. */
const aniListPage = /^\/(anime|manga|character)\/([1-9]\d{0,9})(?:\/[^/]*)?$/u;
/** Covers and character portraits on AniList's image host. Its "no picture" image is left out. */
const aniListImage = /^\/file\/anilistcdn\/(?:media\/(?:anime|manga)\/cover|character)\/(?:extraLarge|large|medium|small)\/(?!default\.)[\w.-]+\.(?:jpe?g|png|webp|gif)$/iu;

/** The credit a picture from AniList carries, as the starter pictures credit AniList. */
export const aniListCredit = "AniList";

export function isAniListTitle(value: unknown): value is string {
  return typeof value === "string" && aniListTitle.test(value);
}

/** A picture title the server can look up again: a Commons file or an AniList entry. */
export function isCatalogPictureTitle(value: unknown): value is string {
  return isCommonsFileTitle(value) || isAniListTitle(value);
}

export function isCatalogArtwork(value: unknown): value is CatalogArtwork {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const artwork = value as Record<string, unknown>;
  if (Object.keys(artwork).length !== 2) return false;
  if (isCommonsFileTitle(artwork.title)) return isCommonsPicture(artwork.picture);
  if (!isAniListTitle(artwork.title) || !isAniListPicture(artwork.picture)) return false;
  // The source link is the page of the entry the title names.
  const [, kind, id] = artwork.title.match(aniListTitle)!;
  const [, pageKind, pageId] = new URL(artwork.picture.sourceUrl).pathname.match(aniListPage)!;
  return kind === pageKind && id === pageId;
}

/** A search result: catalog artwork with, optionally, a plain label of at most 200 characters. */
export function isPictureChoice(value: unknown): value is PictureChoice {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const { label, ...artwork } = value as Record<string, unknown>;
  return (label === undefined || (typeof label === "string" && label.trim().length > 0 && label.length <= 200)) &&
    isCatalogArtwork(artwork);
}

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

function hasOnlyPictureKeys(picture: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(picture).every((key) => keys.includes(key));
}

/** A licensed Wikimedia Commons image, as the fandom catalog and the Commons picture search return it. */
export function isCommonsPicture(value: unknown): value is CatalogPicture {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const picture = value as Record<string, unknown>;
  return hasOnlyPictureKeys(picture, ["url", "sourceUrl", "credit", "license"]) &&
    (isHttpsAt(picture.url, "upload.wikimedia.org", /^\/wikipedia\/commons\//u) ||
      isHttpsAt(picture.url, "thumb.wikimedia.org", /^\/wikipedia\/commons\/thumb\//u)) &&
    isHttpsAt(picture.sourceUrl, "commons.wikimedia.org", /^\/wiki\/File(?::|%3A)/iu) &&
    typeof picture.credit === "string" && picture.credit.trim().length > 0 && picture.credit.length <= 1_000 &&
    (picture.license === undefined || isHttpsAt(picture.license, "creativecommons.org", /^\/(?:licenses|publicdomain)\//u));
}

/**
 * Official art linked from AniList: a cover or portrait on AniList's image host, its page on anilist.co, and the
 * credit "AniList". It carries no licence, since the art belongs to its publisher.
 */
export function isAniListPicture(value: unknown): value is CatalogPicture {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const picture = value as Record<string, unknown>;
  const image = typeof picture.url === "string" ? URL.parse(picture.url) : null;
  return hasOnlyPictureKeys(picture, ["url", "sourceUrl", "credit"]) &&
    isHttpsAt(picture.url, "s4.anilist.co", aniListImage) && !image?.search && !image?.hash &&
    isHttpsAt(picture.sourceUrl, "anilist.co", aniListPage) &&
    picture.credit === aniListCredit;
}

/** A picture from one of the catalog's sources: a licensed Commons image or AniList's official art. */
export function isCatalogPicture(value: unknown): value is CatalogPicture {
  return isCommonsPicture(value) || isAniListPicture(value);
}
