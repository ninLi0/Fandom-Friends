import { describe, expect, test } from "bun:test";
import { startApp, type Answer, type Caller } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
type App = Awaited<ReturnType<typeof startApp>>;
type Person = { call: Caller; handle: string; bio: string };

async function done(result: Promise<Answer>) {
  const { status, body } = await result;
  expect(status).toBe(200);
  return body;
}

async function publish(app: App, handle: string): Promise<Person> {
  const call = await app.person(handle);
  const { bio } = await done(call("/bios/start", { name: "Intro" }));
  await done(call("/sharing/claim", { handle }));
  await done(call("/sharing/display", { bio }));
  await done(call("/sharing/open"));
  return { call, handle, bio };
}

function send(from: Person, to: Person) {
  return from.call("/connections/send", { handle: to.handle, bio: to.bio });
}

function card(from: Person, to: Person) {
  return done(from.call("/connections/card", { handle: to.handle }));
}

function updates(person: Person) {
  return done(person.call("/match/updates"));
}

describe("connection requests from Find Friends", () => {
  test("one request is delivered only to its recipient, and accepting creates a match", async () => {
    const app = await startApp(database());
    const alice = await publish(app, "alice");
    const bob = await publish(app, "bob");
    const carol = await publish(app, "carol");
    await done(alice.call("/contacts/set", { links: [], discord: "alice_private" }));
    // A sender can introduce themselves using an unlisted public bio.
    await done(alice.call("/sharing/close"));
    expect((await card(alice, bob)).status).toBe("available");
    const sends = await Promise.all([done(send(alice, bob)), done(send(alice, bob))]);
    expect(sends.map(result => result.status)).toEqual(["sent", "sent"]);
    expect(await card(alice, bob)).toMatchObject({ status: "sent", request: null });
    const { matches, requests } = await updates(bob);
    expect(matches).toEqual([]);
    expect(requests).toEqual([{ handle: "alice", request: expect.any(String) }]);
    expect((await updates(alice)).requests).toEqual([]);
    expect((await updates(carol)).requests).toEqual([]);
    expect((await done(bob.call("/match/screen"))).matches).toEqual([]);
    const incoming = await card(bob, alice);
    expect(incoming).toMatchObject({ status: "incoming", request: requests[0].request });
    expect((await card(carol, alice)).request).toBeNull();
    expect((await card(bob, carol)).request).toBeNull();
    expect(await done(app.visitor("/cards/view", { handle: alice.handle }))).not.toHaveProperty("request");
    expect(JSON.stringify(incoming)).not.toContain("alice_private");
    const request = incoming.request;
    expect((await alice.call("/connections/respond", { request, accept: true })).status).toBe(404);
    expect((await carol.call("/connections/respond", { request, accept: true })).status).toBe(404);
    expect(await done(bob.call("/connections/respond", { request, accept: true }))).toEqual({ saved: true });
    expect((await updates(bob)).requests).toEqual([]);
    expect((await updates(alice)).matches).toMatchObject([{ handle: "bob" }]);
    expect(await card(alice, bob)).toMatchObject({ status: "connected", request: null });
    expect(await card(bob, alice)).toMatchObject({ status: "connected", request: null });
    expect((await done(bob.call("/match/screen"))).matches).toMatchObject([
      { handle: "alice", contacts: { discord: "alice_private" } },
    ]);
  });

  test("declining clears the notification and repeated sends do not recreate it", async () => {
    const app = await startApp(database());
    const alice = await publish(app, "alice");
    const bob = await publish(app, "bob");
    await done(send(alice, bob));
    const { request } = (await updates(bob)).requests[0];
    await done(bob.call("/connections/respond", { request, accept: false }));
    expect(await card(alice, bob)).toMatchObject({ status: "sent", request: null });
    expect(await card(bob, alice)).toMatchObject({ status: "available", request: null });
    await done(send(alice, bob));
    expect(await updates(bob)).toMatchObject({ requests: [], matches: [] });
    expect((await bob.call("/connections/respond", { request, accept: true })).status).toBe(404);
  });

  test("sending requires a displayed sender and the exact, currently listed recipient card", async () => {
    const app = await startApp(database());
    const alice = await publish(app, "alice");
    const bob = await publish(app, "bob");
    const target = { handle: bob.handle, bio: bob.bio };
    for (const [path, body] of [
      ["/connections/card", { handle: bob.handle }], ["/connections/send", target],
      ["/connections/respond", { request: "unknown", accept: true }],
    ] as const) expect((await app.visitor(path, body)).status).toBe(401);
    expect((await send(alice, alice)).status).toBe(404);
    expect((await alice.call("/connections/send", { ...target, sender: "carol" })).status).toBe(400);
    await done(alice.call("/sharing/hide"));
    expect((await card(alice, bob)).status).toBe("needs-bio");
    expect((await send(alice, bob)).body.code).toBe("CONNECTION_BIO_REQUIRED");
    await done(alice.call("/sharing/display", { bio: alice.bio }));
    await done(bob.call("/sharing/close"));
    expect((await send(alice, bob)).status).toBe(404);
    const { bio } = await done(bob.call("/bios/start", { name: "New card" }));
    await done(bob.call("/sharing/display", { bio }));
    await done(bob.call("/sharing/open"));
    expect((await send(alice, bob)).status).toBe(404);
    expect((await updates(bob)).requests).toEqual([]);
    expect((await card(alice, bob)).bio).toBe(bio);
  });

  test("private interest stays private, and deleting a sender removes their request", async () => {
    const app = await startApp(database());
    const alice = await publish(app, "alice");
    const bob = await publish(app, "bob");
    await done(alice.call("/match/choose", { handle: "bob", bio: bob.bio, interested: true }));
    expect((await updates(bob)).requests).toEqual([]);
    expect((await card(bob, alice)).status).toBe("available");
    await done(send(alice, bob));
    const { request } = (await updates(bob)).requests[0];
    await done(alice.call("/account/delete", { username: "alice", password: "alice-test-password" }));
    expect((await updates(bob)).requests).toEqual([]);
    expect((await bob.call("/connections/respond", { request, accept: true })).status).toBe(404);
  });
});
