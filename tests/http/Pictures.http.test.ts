import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { startApp, type Answer } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
async function done(request: Promise<Answer>) {
  const response = await request;
  expect(response.status).toBe(200);
  return response.body;
}
async function image() {
  const bytes = await sharp({ create: { width: 16, height: 12, channels: 3, background: "#d9bd86" } }).png().toBuffer();
  return "data:image/png;base64," + bytes.toString("base64");
}

describe("pictures on starred tags", () => {
  test("the larger request allowance applies only to bounded picture uploads", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "Large picture" }));
    const tag = await app.tag("Sketch swaps");
    await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/tags/star", { bio, tag, starred: true }));
    const bytes = await sharp(randomBytes(900 * 600 * 3), { raw: { width: 900, height: 600, channels: 3 } }).png().toBuffer();
    const data = "data:image/png;base64," + bytes.toString("base64");
    expect(data.length).toBeGreaterThan(1_048_576);
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "Large test image" }));
    expect((await done(alice("/bios/view", { bio }))).card.pictures).toHaveLength(1);
    // The adapter rejects over-limit bodies before parsing/endpoint validation, with no detail sentence.
    const ordinary = await alice("/bios/details", { bio, displayName: "Alice", note: data });
    expect(ordinary.status).toBe(400);
    expect(ordinary.body).toEqual({ error: "INVALID_REQUEST" });
    const oversized = await alice("/bios/pictures/set", { bio, tag, data: "x".repeat(3 * 1024 * 1024), credit: "" });
    expect(oversized.status).toBe(400);
    expect(oversized.body).toEqual({ error: "INVALID_REQUEST" });
  });

  test("only the owner may upload, only to a current starred tag, and all input is bounded", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    const { bio } = await done(alice("/bios/start", { name: "Private draft" }));
    const tag = await app.tag("Frieren");
    const input = { bio, tag, data: await image(), credit: "My art" };
    expect((await app.visitor("/bios/pictures/set", input)).status).toBe(401);
    expect((await bob("/bios/pictures/set", input)).status).toBe(404);
    expect((await alice("/bios/pictures/set", input)).body.code).toBe("PICTURE_REQUIRES_STAR");
    await done(alice("/bios/tags/add", { bio, tag }));
    expect((await alice("/bios/pictures/set", input)).body.code).toBe("PICTURE_REQUIRES_STAR");
    await done(alice("/bios/tags/star", { bio, tag, starred: true }));
    await done(alice("/bios/pictures/set", input));
    expect((await alice("/bios/pictures/set", { ...input, owner: "bob" })).status).toBe(400);
    expect((await alice("/bios/pictures/set", { ...input, data: { $ne: "" } })).status).toBe(400);
    expect((await alice("/bios/pictures/set", { ...input, data: "data:image/png;base64,AAAA" })).body.code).toBe("INVALID_PICTURE");
    expect((await bob("/bios/pictures/remove", { bio, tag })).status).toBe(404);
    expect((await done(alice("/bios/view", { bio }))).card.pictures).toHaveLength(1);
  });

  test("saved pictures follow bio publication and edits; no unauthenticated draft lookup exists", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "My sketch" }));
    const tag = await app.tag("Fern");
    await done(alice("/bios/tags/add", { bio, tag }));
    await done(alice("/bios/tags/star", { bio, tag, starred: true }));
    const data = await image();
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "Art by Alice" }));
    expect((await app.visitor("/bios/view", { bio })).status).toBe(401);
    await done(alice("/sharing/claim", { handle: "alice" }));
    expect((await app.visitor("/cards/view", { handle: "alice" })).status).toBe(404);
    await done(alice("/sharing/display", { bio }));
    const publicCard = (await done(app.visitor("/cards/view", { handle: "alice" }))).card;
    expect(publicCard.pictures).toEqual((await done(alice("/bios/view", { bio }))).card.pictures);
    expect(publicCard.pictures[0]).toMatchObject({ tag, credit: "Art by Alice", url: expect.stringContaining("data:image/webp;base64,") });
    await done(alice("/bios/pictures/set", { bio, tag, data, credit: "Revised credit" }));
    expect((await done(app.visitor("/cards/view", { handle: "alice" }))).card.pictures[0].credit).toBe("Revised credit");
    await done(alice("/sharing/hide"));
    expect((await app.visitor("/cards/view", { handle: "alice" })).status).toBe(404);
  });

  test("unstar, tag removal, and bio deletion clear stored pictures", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const { bio } = await done(alice("/bios/start", { name: "My art" }));
    const tag = await app.tag("Frieren");
    const data = await image();
    await done(alice("/bios/tags/add", { bio, tag }));
    for (const action of ["unstar", "remove", "discard"]) {
      await done(alice("/bios/tags/star", { bio, tag, starred: true }));
      await done(alice("/bios/pictures/set", { bio, tag, data, credit: "" }));
      if (action === "unstar") await done(alice("/bios/tags/star", { bio, tag, starred: false }));
      if (action === "remove") await done(alice("/bios/tags/remove", { bio, tag }));
      if (action === "discard") await done(alice("/bios/discard", { bio }));
      expect(await app.runtime.instances.Illustrating._pictures({ item: bio })).toEqual([]);
      if (action === "remove") await done(alice("/bios/tags/add", { bio, tag }));
    }
  });
});
