export type CatalogPicture = {
  url: string;
  sourceUrl: string;
  credit: string;
  license?: string;
};

type Fetch = (url: URL, init: RequestInit) => Promise<Response>;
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
  query?: {
    normalized?: TitleChange[];
    redirects?: TitleChange[];
    pages?: { title: string; imageinfo?: ImageInfo[] }[];
  };
};

const endpoint = "https://commons.wikimedia.org/w/api.php";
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

/** Fetches reusable thumbnails and their attribution in one request. Images are optional. */
export async function commonsPictures(
  titles: string[],
  request: Fetch,
  userAgent: string,
  signal: AbortSignal,
): Promise<Map<string, CatalogPicture>> {
  const pictures = new Map<string, CatalogPicture>();
  if (titles.length === 0) return pictures;

  try {
    const url = new URL(endpoint);
    url.search = new URLSearchParams({
      action: "query",
      prop: "imageinfo",
      iiprop: "url|mime|thumbmime|extmetadata",
      iiurlwidth: "250",
      iiextmetadatafilter: "Artist|Attribution|LicenseShortName|LicenseUrl",
      titles: titles.join("|"),
      redirects: "1",
      format: "json",
      formatversion: "2",
    }).toString();
    const response = await request(url, { headers: { "User-Agent": userAgent, Accept: "application/json" }, signal });
    if (!response.ok) return pictures;
    const { query } = await response.json() as CommonsReply;
    const pages = new Map(query?.pages?.map(({ title, imageinfo }) => [title, imageinfo?.[0]]));
    const normalized = new Map(query?.normalized?.map(({ from, to }) => [from, to]));
    const redirects = new Map(query?.redirects?.map(({ from, to }) => [from, to]));

    for (const requested of titles) {
      const canonical = normalized.get(requested) ?? requested;
      const image = pages.get(redirects.get(canonical) ?? canonical);
      const picture = image && pictureFrom(image);
      if (picture) pictures.set(requested, picture);
    }
  } catch {
    // A failed image lookup should still leave the corresponding catalog results available.
  }
  return pictures;
}
