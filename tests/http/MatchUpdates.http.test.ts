import { describe, expect, test } from "bun:test";
import { origin, startApp, type Answer, type Caller } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();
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
  await done(call("/sharing/claim", { handle: name }));
  await done(call("/sharing/display", { bio }));
  await done(call("/sharing/open"));
  return { call, handle: name, bio };
}
async function interested(from: Person, to: Person) {
  await done(from.call("/match/choose", { handle: to.handle, bio: to.bio, interested: true }));
}
async function pair(a: Person, b: Person) { await interested(a, b); await interested(b, a); }
async function updates(person: Person) { return (await done(person.call("/match/updates"))).matches; }

describe("persistent new matches", () => {
  test("undoing the last Interested choice removes both notices and private contact access", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    const carol = await person(app, "carol");
    await interested(bob, alice);
    const choice = await done(alice.call("/match/choose", { handle: bob.handle, bio: bob.bio, interested: true }));
    await done(bob.call("/contacts/set", { links: [], discord: "private_contact" }));
    const original = (await updates(alice))[0];
    expect((await done(alice.call("/match/screen"))).matches[0].contacts.discord).toBe("private_contact");
    expect((await app.visitor("/match/undo-choice", { choice: choice.choice })).status).toBe(401);
    expect((await carol.call("/match/undo-choice", { choice: choice.choice })).body.code).toBe("NO_CHOICE");
    expect((await alice.call("/match/undo-choice", { choice: choice.choice, user: "bob" })).status).toBe(400);
    await done(alice.call("/sharing/close"));
    await done(bob.call("/sharing/hide"));
    // Withdrawal is still allowed after sharing changes; it uses the exact choice receipt.
    await done(alice.call("/match/undo-choice", { choice: choice.choice }));
    expect(await updates(alice)).toEqual([]);
    expect(await updates(bob)).toEqual([]);
    expect((await done(alice.call("/match/screen"))).matches).toEqual([]);
    expect((await done(bob.call("/match/screen"))).matches).toEqual([]);
    await done(alice.call("/sharing/open"));
    await done(bob.call("/sharing/display", { bio: bob.bio }));
    await done(bob.call("/sharing/open"));
    expect((await done(alice.call("/match/screen"))).candidates.map((row: Person) => row.handle)).toContain(bob.handle);
    await interested(alice, bob);
    expect((await updates(alice))[0].notice).not.toBe(original.notice);
    expect((await alice.call("/match/seen", { match: original.match, notice: original.notice })).body.code).toBe("NO_MATCH");
    expect((await alice.call("/match/undo-choice", { choice: choice.choice })).body.code).toBe("NO_CHOICE");
    expect((await updates(alice))[0].seen).toBe(false);
  });

  test("reads do not acknowledge; each participant's seen state and each pair stay independent", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    const carol = await person(app, "carol");
    await interested(alice, bob);
    expect(await updates(alice)).toEqual([]);
    expect(await updates(bob)).toEqual([]);
    await interested(bob, alice);
    await pair(alice, carol);
    await done(bob.call("/contacts/set", { links: [], discord: "private_username" }));
    const initial = await updates(alice);
    expect(initial).toHaveLength(2);
    expect(initial.every((row: { seen: boolean }) => row.seen === false)).toBe(true);
    for (const row of initial) expect(Object.keys(row).sort()).toEqual(["handle", "match", "notice", "seen"]);
    await done(alice.call("/match/screen"));
    expect(await updates(alice)).toEqual(initial);
    const bobMatch = initial.find((row: { handle: string }) => row.handle === "bob");
    expect(await done(alice.call("/match/seen", { match: bobMatch.match, notice: bobMatch.notice }))).toEqual({ saved: true });
    await done(alice.call("/match/seen", { match: bobMatch.match, notice: bobMatch.notice }));
    expect((await updates(alice)).find((row: { handle: string }) => row.handle === "bob").seen).toBe(true);
    expect((await updates(alice)).find((row: { handle: string }) => row.handle === "carol").seen).toBe(false);
    expect((await updates(bob))[0].seen).toBe(false);
    const screen = await done(alice.call("/match/screen"));
    expect(screen.matches.find((row: { match: string }) => row.match === bobMatch.match).seen).toBe(true);

    await done(alice.call("/auth/sign-out"));
    const restarted = await startApp(database());
    const signIn = await restarted.visitor("/auth/sign-in", { username: "alice", password: "alice-test-password" });
    expect(signIn.status).toBe(200);
    const response = await restarted.runtime.handle(new Request(origin + "/api/match/updates", {
      method: "POST", headers: { Origin: origin, "Content-Type": "application/json", Cookie: signIn.cookie! }, body: "{}",
    }));
    expect(response.status).toBe(200);
    const restored = await response.json() as { matches: { match: string; seen: boolean }[] };
    expect(restored.matches.find(row => row.match === bobMatch.match)?.seen).toBe(true);
  });

  test("authentication and mutual membership are required; callers cannot acknowledge for someone else", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    const carol = await person(app, "carol");
    await pair(bob, carol);
    const bobNotice = (await updates(carol))[0];
    const bobId = bobNotice.match;
    expect((await app.visitor("/match/updates")).status).toBe(401);
    expect((await app.visitor("/match/seen", { match: bobId, notice: bobNotice.notice })).status).toBe(401);
    for (const match of [bobId, crypto.randomUUID()]) {
      const result = await alice.call("/match/seen", { match, notice: bobNotice.notice });
      expect(result.status).toBe(404);
      expect(result.body.code).toBe("NO_MATCH");
    }
    await interested(alice, bob);
    expect((await alice.call("/match/seen", { match: bobId, notice: bobNotice.notice })).status).toBe(404);
    expect(await updates(alice)).toEqual([]);
    await interested(bob, alice);
    for (const injection of [{ user: "carol" }, { viewer: "carol" }, { owner: "carol" }]) {
      expect((await alice.call("/match/seen", { match: bobId, notice: bobNotice.notice, ...injection })).status).toBe(400);
      expect((await alice.call("/match/updates", injection)).status).toBe(400);
    }
    expect((await alice.call("/match/seen", { match: { $ne: "" } })).status).toBe(400);
    expect((await updates(alice))[0].seen).toBe(false);
    expect((await updates(carol))[0].seen).toBe(false);
  });

  test("closing discovery retains notices; hiding a card removes it; handle and bio changes preserve seen identity", async () => {
    const app = await startApp(database());
    const alice = await person(app, "alice");
    const bob = await person(app, "bob");
    await pair(alice, bob);
    const original = (await updates(alice))[0];
    await done(bob.call("/sharing/close"));
    expect(await updates(alice)).toEqual([original]);
    await done(alice.call("/match/seen", { match: original.match, notice: original.notice }));
    await done(bob.call("/sharing/hide"));
    expect(await updates(alice)).toEqual([]);
    await done(bob.call("/sharing/release"));
    const carol = await person(app, "carol");
    await done(carol.call("/sharing/hide"));
    await done(carol.call("/sharing/release"));
    await done(carol.call("/sharing/claim", { handle: "bob" }));
    await done(carol.call("/sharing/display", { bio: carol.bio }));
    expect(await updates(alice)).toEqual([]);
    await done(bob.call("/sharing/claim", { handle: "bob-returned" }));
    const { bio } = await done(bob.call("/bios/start", { name: "A new bio" }));
    await done(bob.call("/sharing/display", { bio }));
    await done(bob.call("/contacts/set", { links: [], discord: "new_contact" }));
    expect(await updates(alice)).toEqual([{ ...original, handle: "bob-returned", seen: true }]);
  });
});
