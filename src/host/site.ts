import { answerExportPicture } from "./export-picture.ts";

/**
 * Routes a request to the API, the card export picture relay, the health check, or the pages.
 */
export function serveSite({ api, pages }: {
  api: (request: Request) => Promise<Response>;
  /** The HTML of the single page, and the bundled browser script served at /app.js. */
  pages: () => Promise<{ page: string; script: string }>;
}) {
  const headers = { "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
  return async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path === "/card-export/picture") return answerExportPicture(request);
    if (path.startsWith("/api/")) {
      const response = await api(request);
      response.headers.set("Referrer-Policy", "no-referrer");
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
    if (path === "/health" && (request.method === "GET" || request.method === "HEAD")) {
      return new Response("ok", { headers });
    }
    const fontAsset = /^\/fonts\/(han-(?:sans|serif|mono)-(?:400|700)(?:-common)?\.woff2|han\.css|OFL\.txt)$/u.exec(path)?.[1];
    if (fontAsset && (request.method === "GET" || request.method === "HEAD")) {
      const file = Bun.file(new URL(`../web/fonts/${fontAsset}`, import.meta.url));
      if (!await file.exists()) return new Response("Not found", { status: 404, headers });
      return new Response(request.method === "HEAD" ? null : file, { headers: {
        ...headers, "Cache-Control": "public, max-age=86400", "Content-Type": file.type,
        "Content-Length": String(file.size),
      } });
    }
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers });
    if (path === "/app.js") {
      const { script } = await pages();
      return new Response(script, { headers: { ...headers, "Content-Type": "text/javascript; charset=utf-8" } });
    }
    // Every address the app knows shows the one page, so a public bio link such as /u/alice opens the app.
    if (path === "/" || path === "/search" || path === "/match" || path === "/notifications" || path === "/account" || path === "/moderate" || path.startsWith("/u/")) {
      const { page } = await pages();
      return new Response(page, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
    }
    return new Response("Not found", { status: 404, headers });
  };
}
