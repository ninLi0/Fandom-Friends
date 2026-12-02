import { expect, test } from "bun:test";
import { searchCommonsPictures, verifyCommonsPicture } from "../../src/catalog/commons.ts";

function image(file: string, license = "CC BY-SA 4.0") {
  return {
    url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${file}`,
    mime: "image/jpeg",
    descriptionurl: `https://commons.wikimedia.org/wiki/File:${file}`,
    extmetadata: { LicenseShortName: { value: license }, Artist: { value: "<b>Artist &amp; Co.</b>" } },
  };
}

test("Commons search ranks valid file results and keeps only reusable artwork", async () => {
  const controller = new AbortController();
  const results = await searchCommonsPictures(" Example work ", {
    userAgent: "FandomFriendsTest/1.0",
    signal: controller.signal,
    async fetch(url, init) {
      expect(url.origin).toBe("https://commons.wikimedia.org");
      expect(url.searchParams.get("generator")).toBe("search");
      expect(url.searchParams.get("gsrnamespace")).toBe("6");
      expect(url.searchParams.get("gsrsearch")).toBe("Example work");
      expect(new Headers(init.headers).get("User-Agent")).toBe("FandomFriendsTest/1.0");
      expect(init.signal).toBe(controller.signal);
      return Response.json({ query: { pages: [
        { title: "File:Second.jpg", index: 3, imageinfo: [image("Second.jpg")] },
        { title: "File:Restricted.jpg", index: 1, imageinfo: [image("Restricted.jpg", "CC BY-NC 4.0")] },
        { title: "File:First_cover.jpg", index: 2, imageinfo: [image("First_cover.jpg")] },
        { title: "File:External.jpg", index: 4, imageinfo: [{ ...image("External.jpg"), url: "https://example.com/External.jpg" }] },
      ] } });
    },
  });

  expect(results.map(({ title }) => title)).toEqual(["File:First cover.jpg", "File:Second.jpg"]);
  expect(results[0]?.picture).toEqual({
    url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/First_cover.jpg",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:First_cover.jpg",
    credit: "Artist & Co. · CC BY-SA 4.0",
    license: "https://creativecommons.org/licenses/by-sa/4.0/",
  });
});

test("Commons verification looks up one file by title and rejects arbitrary URLs", async () => {
  const requests: (string | null)[] = [];
  const options: Parameters<typeof verifyCommonsPicture>[1] = {
    async fetch(url) {
      requests.push(url.searchParams.get("titles"));
      expect(url.searchParams.get("redirects")).toBe("1");
      return Response.json({ query: {
        redirects: [{ from: "File:Old cover.jpg", to: "File:New cover.jpg" }],
        pages: [{ title: "File:New cover.jpg", imageinfo: [image("New_cover.jpg", "CC0 1.0")] }],
      } });
    },
  };

  expect(await verifyCommonsPicture("https://example.com/cover.jpg", options)).toBeUndefined();
  expect(await verifyCommonsPicture("File:Old.jpg|File:Other.jpg", options)).toBeUndefined();
  expect(await verifyCommonsPicture("File:Old cover.jpg", options)).toMatchObject({
    sourceUrl: "https://commons.wikimedia.org/wiki/File:New_cover.jpg",
  });
  expect(requests).toEqual(["File:Old cover.jpg"]);
});

test("Commons distinguishes unavailable search from no matching images", async () => {
  await expect(searchCommonsPictures("Example", {
    fetch: async () => Response.json({ error: { code: "ratelimited" } }),
  })).rejects.toThrow("unsuccessful response");
  expect(await searchCommonsPictures("Example", {
    fetch: async () => Response.json({ query: { pages: [] } }),
  })).toEqual([]);
});
