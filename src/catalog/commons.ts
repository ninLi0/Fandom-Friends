export type CatalogPicture = {
  url: string;
  sourceUrl: string;
  credit: string;
  license?: string;
};

export type CommonsPictureResult = { title: string; picture: CatalogPicture };

type Fetch = (url: URL, init: RequestInit) => Promise<Response>;
type SearchOptions = { fetch?: Fetch; userAgent?: string; signal?: AbortSignal };
type Metadata = { value?: string };
type ImageInfo = {
  url?: string;
  thumburl?: string;
  descriptionurl?: string;
  mime?: string;
  thumbmime?: string;
  extmetadata?: Record<string, Metadata>;
};
type TitleChange = { from: string; to: string };
type CommonsReply = {
  error?: unknown;
  query?: {
    normalized?: TitleChange[];
    redirects?: TitleChange[];
    pages?: { title: string; index?: number; imageinfo?: ImageInfo[] }[];
  };
};

const endpoint = "https://commons.wikimedia.org/w/api.php";
const defaultUserAgent = "FandomFriends/0.1 (https://github.com/ninLi0/Fandom-Friends)";
const requestTimeoutMs = 5_000;
const searchResultLimit = 12;
const imageMimes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"]);
const publicDomain = /^(?:public domain(?: mark)?(?: 1\.0)?|cc0(?: 1\.0)?)$/iu;
const creativeCommons = /^CC (BY(?:-SA)?) (1\.0|2\.[05]|3\.0|4\.0)(?: (?:International|Unported|Generic))?$/iu;

export function commonsFileTitle(file: string): string | undefined {
  const name = file.trim().replaceAll("_", " ").normalize("NFC");
  if (name.length > 250 || /[|\u0000-\u001f]/u.test(name) || !/\.(?:jpe?g|png|webp|gif|svg)$/iu.test(name)) return undefined;
  return `File:${name}`;
}

const entities: Record<string, string> = { amp: "&", apos: "'", quot: '"', nbsp: " ", lt: "<", gt: ">" };

function plainText(value: string | undefined): string {
  return (value ?? "")
    .replace(/<[^>]*>/gu, " ")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/giu, (reference, entity: string) => {
      if (!entity.startsWith("#")) return Object.hasOwn(entities, entity) ? entities[entity] : reference;
      const hex = entity[1]?.toLowerCase() === "x";
      const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : reference;
    })
    .replace(/[<>\u0000-\u0008\u000e-\u001f]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function supportedUrl(value: string | undefined, host: string, path: RegExp): URL | undefined {
  if (!value) return undefined;
  const url = URL.parse(value);
  if (url?.protocol !== "https:" || url.host !== host || url.username || url.password || !path.test(url.pathname)) return undefined;
  return url;
}

function pictureFrom(image: ImageInfo): CatalogPicture | undefined {
  const preview = imageMimes.has(image.thumbmime ?? "")
    ? supportedUrl(image.thumburl, "thumb.wikimedia.org", /^\/wikipedia\/commons\/thumb\//u)
      ?? supportedUrl(image.thumburl, "upload.wikimedia.org", /^\/wikipedia\/commons\/thumb\//u)
    : undefined;
  const original = imageMimes.has(image.mime ?? "")
    ? supportedUrl(image.url, "upload.wikimedia.org", /^\/wikipedia\/commons\//u)
    : undefined;
  const url = preview ?? original;
  const sourceUrl = supportedUrl(image.descriptionurl, "commons.wikimedia.org", /^\/wiki\/File(?::|%3A)/iu);
  if (!url || !sourceUrl) return undefined;
  // The metadata API adds campaign tracking to URLs for display on Commons.
  url.search = "";

  const metadata = image.extmetadata;
  const licenseName = plainText(metadata?.LicenseShortName?.value);
  const author = plainText(metadata?.Attribution?.value) || plainText(metadata?.Artist?.value);
  const licensed = licenseName.match(creativeCommons);
  if (!publicDomain.test(licenseName) && !(licensed && author)) return undefined;

  const providedLicense = metadata?.LicenseUrl?.value?.replace(/^http:/u, "https:");
  const license = supportedUrl(providedLicense, "creativecommons.org", /^\/(?:licenses|publicdomain)\//u)?.href
    ?? (licensed ? `https://creativecommons.org/licenses/${licensed[1].toLowerCase()}/${licensed[2]}/` : undefined);
  const credit = `${author || "Wikimedia Commons"} · ${licenseName}`;
  return { url: url.href, sourceUrl: sourceUrl.href, credit, ...(license ? { license } : {}) };
}

async function queryImages(
  parameters: Record<string, string>,
  request: Fetch,
  userAgent: string,
  signal: AbortSignal,
): Promise<CommonsReply["query"]> {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    action: "query",
    prop: "imageinfo",
    iiprop: "url|mime|thumbmime|extmetadata",
    iiurlwidth: "250",
    iiextmetadatafilter: "Artist|Attribution|LicenseShortName|LicenseUrl",
    format: "json",
    formatversion: "2",
    ...parameters,
  }).toString();
  const response = await request(url, { headers: { "User-Agent": userAgent, Accept: "application/json" }, signal });
  if (!response.ok) throw new Error(`Wikimedia Commons responded with HTTP ${response.status}.`);
  const reply = await response.json() as CommonsReply | null;
  if (!reply || typeof reply !== "object" || reply.error !== undefined) {
    throw new Error("Wikimedia Commons returned an unsuccessful response.");
  }
  return reply.query;
}

async function lookupPictures(titles: string[], request: Fetch, userAgent: string, signal: AbortSignal) {
  const pictures = new Map<string, CatalogPicture>();
  if (titles.length === 0) return pictures;
  const query = await queryImages({ titles: titles.join("|"), redirects: "1" }, request, userAgent, signal);
  const pages = new Map(query?.pages?.map(({ title, imageinfo }) => [title, imageinfo?.[0]]));
  const normalized = new Map(query?.normalized?.map(({ from, to }) => [from, to]));
  const redirects = new Map(query?.redirects?.map(({ from, to }) => [from, to]));

  for (const requested of titles) {
    const canonical = normalized.get(requested) ?? requested;
    const image = pages.get(redirects.get(canonical) ?? canonical);
    const picture = image && pictureFrom(image);
    if (picture) pictures.set(requested, picture);
  }
  return pictures;
}

/** Fetches reusable thumbnails and their attribution in one request. Images are optional. */
export async function commonsPictures(
  titles: string[],
  request: Fetch,
  userAgent: string,
  signal: AbortSignal,
): Promise<Map<string, CatalogPicture>> {
  try {
    return await lookupPictures(titles, request, userAgent, signal);
  } catch {
    // A failed image lookup should still leave the corresponding catalog results available.
    return new Map();
  }
}

function normalizedPictureTitle(title: string): string | undefined {
  if (!/^File:/iu.test(title)) return undefined;
  return commonsFileTitle(title.slice(5));
}

/** Searches Commons file pages and returns reusable image results in relevance order. */
export async function searchCommonsPictures(
  text: string,
  { fetch: request = fetch, userAgent = defaultUserAgent, signal = AbortSignal.timeout(requestTimeoutMs) }: SearchOptions = {},
): Promise<CommonsPictureResult[]> {
  const search = text.trim();
  if (!search) return [];
  const query = await queryImages({
    generator: "search",
    gsrnamespace: "6",
    gsrsearch: search,
    gsrlimit: String(searchResultLimit),
  }, request, userAgent, signal);
  const pages = [...(query?.pages ?? [])].sort((left, right) =>
    (left.index ?? Number.MAX_SAFE_INTEGER) - (right.index ?? Number.MAX_SAFE_INTEGER),
  );
  return pages.slice(0, searchResultLimit).flatMap(({ title, imageinfo }) => {
    const normalized = normalizedPictureTitle(title);
    const image = imageinfo?.[0];
    const picture = image && pictureFrom(image);
    return normalized && picture ? [{ title: normalized, picture }] : [];
  });
}

/** Looks up a selected file again on the server before saving its picture and credit. */
export async function verifyCommonsPicture(
  title: string,
  { fetch: request = fetch, userAgent = defaultUserAgent, signal = AbortSignal.timeout(requestTimeoutMs) }: SearchOptions = {},
): Promise<CatalogPicture | undefined> {
  const normalized = normalizedPictureTitle(title);
  if (!normalized) return undefined;
  return (await lookupPictures([normalized], request, userAgent, signal)).get(normalized);
}
