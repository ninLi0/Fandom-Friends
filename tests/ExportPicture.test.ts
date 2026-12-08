import { expect, test } from "bun:test";
import sharp from "sharp";
import { answerExportPicture } from "../src/host/export-picture.ts";

const aniList = "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/example.jpg";
const banner = "https://s4.anilist.co/file/anilistcdn/media/anime/banner/example.jpg";
const commons = "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.png";
const commonsSvg = "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.svg";
const thumbnail = "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.svg/250px-Example.svg.png";

function exportRequest(source: string): Request {
  const url = new URL("http://localhost/card-export/picture");
  url.searchParams.set("url", source);
  return new Request(url, { headers: { Cookie: "session=example" } });
}

function fakeFetch(respond: (...args: Parameters<typeof fetch>) => Response): typeof fetch {
  return Object.assign(async (...args: Parameters<typeof fetch>) => respond(...args), { preconnect: fetch.preconnect });
}

test("normalizes linked AniList and Wikimedia images to same-origin, verified raster bytes", async () => {
  const input = await sharp({ create: { width: 12, height: 9, channels: 3, background: "#e08040" } }).png().toBuffer();
  for (const source of [aniList, banner, commons, commonsSvg, thumbnail, thumbnail.replace("thumb.wikimedia.org", "upload.wikimedia.org")]) {
    const response = await answerExportPicture(exportRequest(source), fakeFetch((url, init) => {
      expect(String(url)).toBe(source === commonsSvg ? thumbnail : source);
      expect(init?.redirect).toBe("error");
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(new Headers(init?.headers).has("Cookie")).toBe(false);
      return new Response(new Uint8Array(input), {
        headers: { "Content-Type": "image/png", "Set-Cookie": "untrusted=1" },
      });
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.has("Set-Cookie")).toBe(false);
    const raster = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
    expect(raster).toMatchObject({ format: "webp", width: 12, height: 9 });
  }
});

test("rejects sources outside the exact artwork hosts and paths before fetching", async () => {
  const invalid = [
    aniList.replace("https:", "http:"),
    aniList.replace("s4.anilist.co", "s4.anilist.co.example.net"),
    aniList.replace("s4.anilist.co", "account@s4.anilist.co"),
    aniList.replace("s4.anilist.co", "s4.anilist.co:443"),
    aniList.replace("s4.anilist.co", "s4.anilist.co:8443"),
    aniList.replace("/cover/", "/unknown/"),
    `${aniList}?token=example`, `${aniList}#art`, `${aniList}?`,
    commons.replace("/commons/", "/en/"),
    commons.replace("Example.png", "Other%2fExample.png"),
  ];
  let requests = 0;
  const fetchPicture = fakeFetch(() => { requests++; return new Response(null); });
  for (const source of invalid) {
    expect((await answerExportPicture(exportRequest(source), fetchPicture)).status).toBe(400);
  }
  expect(requests).toBe(0);
});

test("fails closed for redirects and HTML mislabeled as an image", async () => {
  const request = exportRequest(aniList);
  const redirect = await answerExportPicture(request, fakeFetch(() => new Response(null, {
    status: 302, headers: { Location: "https://example.net/cover.png" },
  })));
  expect(redirect.status).toBe(502);
  expect(redirect.headers.has("Location")).toBe(false);

  const mislabeled = await answerExportPicture(request, fakeFetch(() => new Response("<html>image</html>", {
    headers: { "Content-Type": "image/png" },
  })));
  expect(mislabeled.status).toBe(415);
  expect(mislabeled.headers.get("Content-Type")).toContain("text/plain");
});

test("limits download bytes even for an image stream without a length header", async () => {
  let cancelled = false;
  const oversized = new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(new Uint8Array(5 * 1024 * 1024 + 1)); },
    cancel() { cancelled = true; },
  });
  const response = await answerExportPicture(exportRequest(commons), fakeFetch(() => new Response(oversized, {
    headers: { "Content-Type": "image/png" },
  })));
  expect(response.status).toBe(413);
  expect(cancelled).toBe(true);
});
