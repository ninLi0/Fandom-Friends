import sharp from "sharp";

const maxImageBytes = 5 * 1024 * 1024;
const headers = {
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

const aniListPath = /^\/file\/anilistcdn\/(?:media\/(?:anime|manga)\/(?:cover\/(?:extraLarge|large|medium|small)|banner)|character\/(?:extraLarge|large|medium|small))\/(?!default\.)[\w.-]+\.(?:jpe?g|png|webp|gif)$/iu;
const commonsFile = /^\/wikipedia\/commons\/[\da-f]\/[\da-f]{2}\/[^/]+\.(?:jpe?g|png|webp|gif)$/iu;
const commonsThumbnail = /^\/wikipedia\/commons\/thumb\/[\da-f]\/[\da-f]{2}\/[^/]+\/[^/]+\.(?:jpe?g|png|webp|gif)$/iu;
const commonsSvg = /^\/wikipedia\/commons\/([\da-f]\/[\da-f]{2}\/([^/]+\.svg))$/iu;

function exportSource(source: string | null): URL | null {
  if (!source || source.length > 2_048 || /[?#\\\u0000-\u0020\u007f]/u.test(source)) return null;
  const url = URL.parse(source);
  if (!url || url.protocol !== "https:" || url.port || !source.startsWith(`${url.origin}/`)) return null;
  if (/%(?:2f|5c|00)/iu.test(url.pathname)) return null;
  const path = url.pathname;
  if (url.hostname === "s4.anilist.co" && aniListPath.test(path)) return url;
  if (url.hostname === "upload.wikimedia.org" && (commonsFile.test(path) || commonsThumbnail.test(path))) return url;
  if (url.hostname === "thumb.wikimedia.org" && commonsThumbnail.test(path)) return url;
  if (url.hostname === "upload.wikimedia.org") {
    // Commons provides raster thumbnails for SVGs, so the app serves only raster data.
    const svg = commonsSvg.exec(path);
    if (svg) return new URL(`https://thumb.wikimedia.org/wikipedia/commons/thumb/${svg[1]}/250px-${svg[2]}.png`);
  }
  return null;
}

async function boundedImage(response: Response): Promise<Buffer | undefined> {
  if (!response.body) return undefined;
  if (Number(response.headers.get("Content-Length")) > maxImageBytes) {
    void response.body.cancel().catch(() => {});
    return undefined;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return Buffer.concat(chunks, length);
      length += value.byteLength;
      if (length > maxImageBytes) {
        void reader.cancel().catch(() => {});
        return undefined;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

function isRasterImage(bytes: Buffer, type: string | undefined): boolean {
  // Check the signature before passing data to Sharp so it only opens raster formats.
  switch (type) {
    case "image/jpeg": return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/png": return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case "image/gif": return ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6));
    case "image/webp": return bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
    default: return false;
  }
}

function unavailable(status: number): Response {
  return new Response("Picture unavailable", { status, headers: {
    ...headers, "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8",
  } });
}

/** Serves a raster copy of trusted catalog artwork for same-origin card export. */
export async function answerExportPicture(request: Request, fetchPicture: typeof fetch = fetch): Promise<Response> {
  if (request.method !== "GET") return unavailable(405);
  const params = new URL(request.url).searchParams;
  const source = params.size === 1 ? exportSource(params.get("url")) : null;
  if (!source) return unavailable(400);

  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(5_000)]);
  try {
    const upstream = await fetchPicture(source, {
      redirect: "error",
      signal,
      headers: {
        "Accept": "image/png, image/jpeg, image/webp, image/gif",
        "User-Agent": "FandomFriends/0.1 (https://github.com/ninLi0/Fandom-Friends)",
      },
    });
    if (!upstream.ok || upstream.redirected) {
      void upstream.body?.cancel().catch(() => {});
      return unavailable(502);
    }
    const bytes = await boundedImage(upstream);
    if (!bytes) return unavailable(413);
    const type = upstream.headers.get("Content-Type")?.split(";", 1)[0]?.trim().toLowerCase();
    if (!isRasterImage(bytes, type)) return unavailable(415);
    signal.throwIfAborted();
    const raster = await sharp(bytes, { limitInputPixels: 16_000_000, failOn: "warning", animated: false })
      .autoOrient().resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .webp({ lossless: true, effort: 1 }).timeout({ seconds: 3 }).toBuffer();
    if (raster.length > maxImageBytes) return unavailable(413);
    return new Response(new Uint8Array(raster), { headers: {
      ...headers,
      "Cache-Control": "private, max-age=300",
      "Content-Type": "image/webp",
      "Content-Length": String(raster.length),
    } });
  } catch {
    return unavailable(502);
  }
}
