import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import { origin, startApp, type Answer, type Caller } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
type App = Awaited<ReturnType<typeof startApp>>;
const credentials = { username: "alice", password: "alice-test-password" };
async function done(request: Promise<Answer>) {
  const answer = await request;
  expect(answer.status).toBe(200);
  return answer.body;
}
async function bio(call: Caller, name: string) {
  const { bio } = await done(call("/bios/start", { name }));
  await done(call("/bios/details", { bio, displayName: name, note: "Private notes" }));
  return bio as string;
}
async function publish(call: Caller, handle: string, bio: string) {
  await done(call("/sharing/claim", { handle }));
  await done(call("/sharing/display", { bio }));
  await done(call("/sharing/open"));
}
async function raw(app: App, path: string, body: unknown, cookie?: string, from = origin) {
  return app.runtime.handle(new Request(origin + "/api" + path, {
    method: "POST", headers: { Origin: from, "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  }));
}

describe("account deletion", () => {
  test("wrong credentials, injected targets, and cross-origin requests change nothing", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    const saved = await bio(alice, "Alice");
    await publish(alice, "alice", saved);
    for (const body of [{ username: "alice", password: "incorrect" }, { username: "unknown", password: credentials.password }]) {
      expect((await bob("/account/delete", body)).status).toBe(401);
    }
    for (const extra of [{ owner: "bob" }, { account: "bob" }, { session: "forged" }]) {
      expect((await alice("/account/delete", { ...credentials, ...extra })).status).toBe(400);
    }
    expect((await raw(app, "/account/delete", credentials, undefined, "https://elsewhere.example")).status).toBe(403);
    expect((await app.visitor("/account/delete", {})).status).toBe(400);
    expect((await alice("/bios/view", { bio: saved })).status).toBe(200);
    expect((await app.visitor("/cards/view", { handle: "alice" })).status).toBe(200);
    expect((await bob("/auth/current")).status).toBe(200);
  });

  test("deletion removes owned data, matches, notices and every session while preserving others and shared vocabulary", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    const aliceBio = await bio(alice, "Alice");
    const privateBio = await bio(alice, "Private introduction");
    const bobBio = await bio(bob, "Bob");
    const tag = await app.tag("Frieren");
    for (const [caller, id] of [[alice, aliceBio], [alice, privateBio], [bob, bobBio]] as const) await done(caller("/bios/tags/add", { bio: id, tag }));
    await publish(alice, "alice", aliceBio);
    await publish(bob, "bob", bobBio);
    await done(alice("/contacts/set", { links: [{ label: "Art", url: "https://example.com/alice" }], discord: "alice.example" }));
    await done(bob("/contacts/set", { links: [], discord: "bob.example" }));
    await done(alice("/match/choose", { handle: "bob", bio: bobBio, interested: true }));
    await done(bob("/match/choose", { handle: "alice", bio: aliceBio, interested: true }));
    const image = "data:image/png;base64," + (await sharp({ create: { width: 2, height: 2, channels: 3, background: "red" } }).png().toBuffer()).toString("base64");
    await app.runtime.instances.Illustrating.set({ item: aliceBio, tag, data: image, credit: "My art" });
    const template = await app.template("Side by side");
    await done(alice("/bios/look/template", { bio: aliceBio, template }));
    const bobBefore = await done(bob("/bios/view", { bio: bobBio }));
    const vocabularyBefore = await done(app.visitor("/tags/suggest", { text: "" }));
    const secondSession = await app.visitor("/auth/sign-in", credentials);

    const response = await raw(app, "/account/delete", credentials, secondSession.cookie);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true, signedOut: true });
    expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect((await alice("/auth/current")).status).toBe(401);
    expect((await raw(app, "/auth/current", {}, secondSession.cookie)).status).toBe(401);
    expect((await app.visitor("/auth/sign-in", credentials)).status).toBe(401);
    expect((await app.visitor("/auth/register", credentials)).body.code).toBe("USERNAME_TAKEN");
    expect((await app.visitor("/cards/view", { handle: "alice" })).status).toBe(404);
    expect((await done(bob("/match/updates"))).matches).toEqual([]);
    expect((await done(bob("/match/screen"))).matches).toEqual([]);
    expect((await done(bob("/search", { tags: [] }))).people).toEqual([]);
    expect(await done(bob("/bios/view", { bio: bobBio }))).toEqual(bobBefore);
    expect(await done(app.visitor("/tags/suggest", { text: "" }))).toEqual(vocabularyBefore);
    expect((await done(bob("/contacts/view"))).contacts.discord).toBe("bob.example");
    for (const name of ["drafting.drafts", "describing.descriptions", "templating.items", "illustrating.items"]) {
      expect(await database().collection(name).countDocuments({ _id: { $in: [aliceBio, privateBio] } as any })).toBe(0);
    }
    expect(await database().collection("tagging.added").countDocuments({ item: { $in: [aliceBio, privateBio] } })).toBe(0);
    expect(await database().collection("contacting.details").countDocuments({ _id: "alice" as any })).toBe(0);
    expect(await database().collection("matching.pairs").countDocuments()).toBe(0);
    expect(await database().collection<{ _id: string; deleted?: boolean }>("authenticating.accounts").findOne({ _id: "alice" })).toEqual({ _id: "alice", deleted: true });
  });

  test("an interrupted cleanup can be retried with credentials after sessions have ended", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    const saved = await bio(alice, "Alice");
    await publish(alice, "alice", saved);
    // A stopped server may have completed only these initial actions. No raw storage writes.
    await app.runtime.instances.Authenticating.beginDeletion(credentials);
    await app.runtime.instances.Sessioning.endAll({ subject: "alice" });
    await app.runtime.instances.Publishing.forget({ user: "alice" });
    await app.runtime.instances.Describing.clearItems({ items: [saved as any] });
    expect((await alice("/auth/current")).status).toBe(401);
    expect((await app.visitor("/auth/sign-in", credentials)).status).toBe(401);
    expect((await app.runtime.instances.Drafting._ownedItems({ owner: "alice" })).items.map(String)).toEqual([saved]);
    expect(await done(app.visitor("/account/delete", credentials))).toEqual({ deleted: true, signedOut: true });
    expect((await app.runtime.instances.Drafting._ownedItems({ owner: "alice" })).items).toEqual([]);
  });

  test("many bios and tag placements are removed within the normal action budget", async () => {
    const app = await startApp(database());
    await app.person("alice");
    const tags = await Promise.all(["Frieren", "Fern", "Sketch swaps"].map(name => app.tag(name)));
    // Concept-action fixtures avoid hundreds of unrelated endpoint setup checks.
    for (let index = 0; index < 80; index += 1) {
      const { draft } = await app.runtime.instances.Drafting.start({ owner: "alice", name: `Bio ${index}` });
      await app.runtime.instances.Describing.set({ item: draft, name: "Alice", text: "Introduction" });
      for (const tag of tags) await app.runtime.instances.Tagging.add({ item: draft, tag: tag as any });
    }
    expect(await done(app.visitor("/account/delete", credentials))).toEqual({ deleted: true, signedOut: true });
    expect(await database().collection("drafting.drafts").countDocuments()).toBe(0);
    expect(await database().collection("describing.descriptions").countDocuments()).toBe(0);
    expect(await database().collection("tagging.added").countDocuments()).toBe(0);
  });
});
