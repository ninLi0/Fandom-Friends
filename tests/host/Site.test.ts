import { expect, test } from "bun:test";
import { serveSite } from "../../src/host/site.ts";

test("notifications and account URLs serve the app on direct visits and reloads", async () => {
  const handle = serveSite({
    api: async () => new Response("API"),
    pages: async () => ({ page: "<main>app</main>", script: "" }),
  });
  for (const path of ["/notifications", "/account"]) {
    const response = await handle(new Request("http://localhost:3000" + path));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/html");
    expect(await response.text()).toBe("<main>app</main>");
  }
  expect((await handle(new Request("http://localhost:3000/missing"))).status).toBe(404);
});

test("card export pictures use the image route", async () => {
  const handle = serveSite({
    api: async () => new Response("API"),
    pages: async () => ({ page: "<main>app</main>", script: "" }),
  });
  const response = await handle(new Request("http://localhost/card-export/picture"));
  expect(response.status).toBe(400);
  expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
});

test("the Chinese font stylesheet serves local WOFF2 faces for each advertised weight", async () => {
  const handle = serveSite({
    api: async () => new Response("API"),
    pages: async () => ({ page: "", script: "" }),
  });
  const request = (path: string, method = "GET") => handle(new Request("http://localhost" + path, { method }));
  const stylesheet = await request("/fonts/han.css");
  expect(stylesheet.headers.get("Content-Type")).toContain("text/css");
  const urls = [...(await stylesheet.text()).matchAll(/url\("([^"]+)"\)/gu)].map((match) => match[1]!);
  expect(new Set(urls).size).toBe(12);
  for (const url of urls) {
    const font = await request(url);
    expect(font.status).toBe(200);
    expect(font.headers.get("Content-Type")).toBe("font/woff2");
    expect(new TextDecoder().decode((await font.arrayBuffer()).slice(0, 4))).toBe("wOF2");
    const head = await request(url, "HEAD");
    expect(head.headers.get("Content-Length")).toBe(font.headers.get("Content-Length"));
    expect(await head.text()).toBe("");
  }
  expect((await request("/fonts/unknown.woff2")).status).toBe(404);
});
