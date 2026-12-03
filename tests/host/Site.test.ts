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
