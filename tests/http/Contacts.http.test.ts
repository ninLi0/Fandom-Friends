import { describe, expect, test } from "bun:test";
import { startApp, type Answer, type Caller } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
const empty = { links: [], discord: "" };
const privateDetails = { links: [{ label: "My art", url: "https://example.com/private-contact-path" }], discord: "private_contact_name" };
type App = Awaited<ReturnType<typeof startApp>>;
type Person = { call: Caller; handle: string; bio: string };

async function done(request: Promise<Answer>) {
  const response = await request;
  expect(response.status).toBe(200);
  return response.body;
}

async function person(app: App, name: string): Promise<Person> {
  const call = await app.person(name);
  const { bio } = await done(call("/bios/start", { name: "Introduction" }));
  await done(call("/bios/details", { bio, displayName: name, note: "Hello!" }));
  await done(call("/sharing/claim", { handle: name }));
  await done(call("/sharing/display", { bio }));
  await done(call("/sharing/open"));
  return { call, handle: name, bio };
}

async function interested(viewer: Person, target: Person) {
  await done(viewer.call("/match/choose", { handle: target.handle, bio: target.bio, interested: true }));
}

async function matches(viewer: Person) { return (await done(viewer.call("/match/screen"))).matches; }

describe("private contact details", () => {
  test("settings are authenticated and cannot select another owner", async () => {
    const app = await startApp(database());
    for (const [path, body] of [["/contacts/view", {}], ["/contacts/set", privateDetails]] as const) {
      expect((await app.visitor(path, body)).status).toBe(401);
    }
    const alice = await app.person("alice");
    const bob = await app.person("bob");
    expect(await done(alice("/contacts/view"))).toEqual({ contacts: empty });
    expect(await done(alice("/contacts/set", privateDetails))).toEqual({ contacts: privateDetails });
    expect(await done(bob("/contacts/view"))).toEqual({ contacts: empty });
    for (const target of [{ owner: "alice" }, { handle: "alice" }, { bio: "guessed-bio" }]) {
      expect((await bob("/contacts/view", target)).status).toBe(400);
      expect((await bob("/contacts/set", { ...privateDetails, ...target })).status).toBe(400);
    }
    expect(await done(alice("/contacts/view"))).toEqual({ contacts: privateDetails });
    expect(await done(bob("/contacts/view"))).toEqual({ contacts: empty });
    await done(alice("/auth/sign-out"));
    expect((await alice("/contacts/view")).status).toBe(401);
    expect((await alice("/contacts/set", empty)).status).toBe(401);
  });

  test("public cards, search, candidates, and one-sided interest expose no contact data", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    const before = {
      public: await done(app.visitor("/cards/view", { handle: bob.handle })),
      search: await done(alice.call("/search", { tags: [] })),
      screen: await done(alice.call("/match/screen")),
      ownBio: await done(bob.call("/bios/view", { bio: bob.bio })),
    };
    await done(bob.call("/contacts/set", privateDetails));
    expect(await done(app.visitor("/cards/view", { handle: bob.handle }))).toEqual(before.public);
    expect(await done(alice.call("/search", { tags: [] }))).toEqual(before.search);
    expect(await done(alice.call("/match/screen"))).toEqual(before.screen);
    expect(await done(bob.call("/bios/view", { bio: bob.bio }))).toEqual(before.ownBio);
    await interested(bob, alice);
    expect(await done(alice.call("/match/screen"))).toEqual(before.screen);
    expect(await matches(bob)).toEqual([]);
    await interested(alice, bob);
    expect((await matches(alice))[0].contacts).toEqual(privateDetails);
    expect((await matches(bob))[0].contacts).toEqual(empty);
    const stranger = await app.person("stranger");
    const unmatched = await done(stranger("/match/screen"));
    expect(unmatched.matches).toEqual([]);
    expect(unmatched.candidates.every((candidate: object) => !Object.hasOwn(candidate, "contacts"))).toBe(true);
    expect(JSON.stringify(unmatched)).not.toContain(privateDetails.discord);
  });

  test("existing matches get edits and removals while contact data remains independent of bios", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    await interested(alice, bob);
    await interested(bob, alice);
    expect((await matches(alice))[0].contacts).toEqual(empty);
    await done(bob.call("/contacts/set", privateDetails));
    expect((await matches(alice))[0].contacts).toEqual(privateDetails);
    const changed = { links: [{ label: "New account", url: "https://example.com/new-account" }], discord: "new_username" };
    await done(bob.call("/contacts/set", changed));
    expect((await matches(alice))[0].contacts).toEqual(changed);
    const { bio } = await done(bob.call("/bios/start", { name: "Another bio" }));
    await done(bob.call("/sharing/display", { bio }));
    await done(bob.call("/bios/discard", { bio: bob.bio }));
    expect((await matches(alice))[0].contacts).toEqual(changed);
    await done(bob.call("/contacts/set", { links: [], discord: changed.discord }));
    expect((await matches(alice))[0].contacts).toEqual({ links: [], discord: changed.discord });
    await done(bob.call("/contacts/set", empty));
    expect((await matches(alice))[0].contacts).toEqual(empty);
  });

  test("discovery can close, but hidden bios and reused handles do not leak methods", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    await done(bob.call("/contacts/set", privateDetails));
    await interested(alice, bob);
    await interested(bob, alice);
    await done(bob.call("/sharing/close"));
    expect((await matches(alice))[0].contacts).toEqual(privateDetails);
    await done(bob.call("/sharing/hide"));
    expect(await matches(alice)).toEqual([]);
    await done(bob.call("/sharing/release"));
    const carol = await app.person("carol");
    const { bio } = await done(carol("/bios/start", { name: "Carol" }));
    await done(carol("/sharing/claim", { handle: bob.handle }));
    await done(carol("/sharing/display", { bio }));
    await done(carol("/sharing/open"));
    await done(carol("/contacts/set", { links: [], discord: "carol_private" }));
    expect(await matches(alice)).toEqual([]);
    const screen = await done(alice.call("/match/screen"));
    expect(screen.candidates.map((candidate: { handle: string }) => candidate.handle)).toEqual(["bob"]);
    expect(JSON.stringify(screen)).not.toContain("carol_private");
    await done(bob.call("/sharing/claim", { handle: "bob-returned" }));
    await done(bob.call("/sharing/display", { bio: bob.bio }));
    expect((await matches(alice))[0]).toMatchObject({ handle: "bob-returned", contacts: privateDetails });
  });

  test("invalid methods and malformed shapes are refused without partial changes", async () => {
    const app = await startApp(database());
    const alice = await app.person("alice");
    await done(alice("/contacts/set", privateDetails));
    for (const url of ["javascript:alert(1)", "http://example.com", "https://name:password@example.com", "https://example.com/line\nbreak"]) {
      const result = await alice("/contacts/set", { links: [{ label: "Art", url }], discord: "changed" });
      expect(result.status).toBe(400);
      expect(result.body.code).toBe("INVALID_CONTACT_URL");
    }
    for (const payload of [
      { links: "not a list", discord: "" },
      { links: [null], discord: "" },
      { links: [{ label: "Art", url: "https://example.com", owner: "alice" }], discord: "" },
      { links: [], discord: { $ne: "" } },
    ]) expect((await alice("/contacts/set", payload)).status).toBe(400);
    expect((await alice("/contacts/set", { links: Array.from({ length: 6 }, () => privateDetails.links[0]), discord: "" })).body.code).toBe("INVALID_CONTACT_LINKS");
    expect((await alice("/contacts/set", { links: [], discord: "two words" })).body.code).toBe("INVALID_DISCORD");
    expect(await done(alice("/contacts/view"))).toEqual({ contacts: privateDetails });
  });
});
