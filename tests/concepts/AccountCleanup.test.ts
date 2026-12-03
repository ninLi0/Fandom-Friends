import { describe, expect, test } from "bun:test";
import { AuthenticatingConcept, InvalidCredentials, UsernameTaken } from "../../src/concepts/Authenticating/Authenticating.ts";
import { DraftingConcept } from "../../src/concepts/Drafting/Drafting.ts";
import { PublishingConcept } from "../../src/concepts/Publishing/Publishing.ts";
import { SessioningConcept, NotSignedIn } from "../../src/concepts/Sessioning/Sessioning.ts";
import { TemplatingConcept } from "../../src/concepts/Templating/Templating.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

describe("account cleanup primitives", () => {
  test("deletion can resume with password proof; finishing erases the verifier and reserves the username", async () => {
    const auth = new AuthenticatingConcept(database(), "Authenticating", { memoryCost: 1024, timeCost: 1 });
    await auth.register({ username: "alice", password: "alice-password" });
    expect(await refusal(() => auth.beginDeletion({ username: "alice", password: "wrong-password" }))).toBeInstanceOf(InvalidCredentials);
    expect(await auth.authenticate({ username: "alice", password: "alice-password" })).toEqual({ account: "alice" });
    await auth.finishDeletion({ account: "alice" });
    expect(await auth.authenticate({ username: "alice", password: "alice-password" })).toEqual({ account: "alice" });
    expect(await auth.beginDeletion({ username: "alice", password: "alice-password" })).toEqual({ account: "alice" });
    expect(await refusal(() => auth.authenticate({ username: "alice", password: "alice-password" }))).toBeInstanceOf(InvalidCredentials);
    expect(await auth.beginDeletion({ username: "alice", password: "alice-password" })).toEqual({ account: "alice" });
    await auth.finishDeletion({ account: "alice" });
    await auth.finishDeletion({ account: "alice" });
    expect(await database().collection<{ _id: string; deleted?: boolean }>("authenticating.accounts").findOne({ _id: "alice" })).toEqual({ _id: "alice", deleted: true });
    expect(await auth._registered({ username: "alice" })).toEqual({ registered: true });
    expect(await refusal(() => auth.beginDeletion({ username: "alice", password: "alice-password" }))).toBeInstanceOf(InvalidCredentials);
    expect(await refusal(() => auth.register({ username: "alice", password: "new-password" }))).toBeInstanceOf(UsernameTaken);
    expect(await refusal(() => auth.beginDeletion({ username: "missing", password: "alice-password" }))).toBeInstanceOf(InvalidCredentials);
  });

  test("ending every session affects only that subject and is repeatable", async () => {
    const sessions = new SessioningConcept<string>(database());
    const first = await sessions.start({ subject: "alice" });
    const second = await sessions.start({ subject: "alice" });
    const bob = await sessions.start({ subject: "bob" });
    await sessions.endAll({ subject: "alice" });
    await sessions.endAll({ subject: "alice" });
    for (const { session } of [first, second]) expect(await refusal(() => sessions.use({ session }))).toBeInstanceOf(NotSignedIn);
    expect(await sessions.use({ session: bob.session })).toEqual({ subject: "bob" });
  });

  test("forgetting publication removes the handle and listing without affecting another user", async () => {
    const publishing = new PublishingConcept(database());
    for (const user of ["alice", "bob"]) {
      await publishing.claim({ user, handle: user });
      await publishing.publish({ publisher: user, item: `${user}-bio` });
      await publishing.list({ publisher: user });
    }
    await publishing.forget({ user: "alice" });
    await publishing.forget({ user: "alice" });
    expect(await publishing._byHandle({ handle: "alice" })).toEqual([]);
    expect(await publishing._publisherOf({ item: "alice-bio" })).toEqual([]);
    expect((await publishing._listed({})).map(row => row.publisher)).toEqual(["bob"]);
  });

  test("bulk draft and look cleanup preserves other items and shared templates", async () => {
    const drafts = new DraftingConcept(database());
    const looks = new TemplatingConcept(database());
    const { template } = await looks.define({ name: "Classic", layout: "Stacked", font: "Serif", palette: "Parchment" });
    const first = await drafts.start({ owner: "alice", name: "One" });
    const second = await drafts.start({ owner: "alice", name: "Two" });
    const other = await drafts.start({ owner: "bob", name: "One" });
    for (const { draft } of [first, second, other]) await looks.apply({ item: draft, template });
    const { items } = await drafts._ownedItems({ owner: "alice" });
    expect(items.sort()).toEqual([first.draft, second.draft].sort());
    await looks.clearItems({ items });
    await looks.clearItems({ items });
    await drafts.forget({ owner: "alice" });
    await drafts.forget({ owner: "alice" });
    expect(await drafts._ownedItems({ owner: "alice" })).toEqual({ items: [] });
    expect((await drafts._draftsOf({ owner: "bob" }))[0]?.draft).toBe(other.draft);
    expect(await looks._styled({ item: first.draft })).toEqual({ styled: false });
    expect(await looks._styled({ item: other.draft })).toEqual({ styled: true });
    expect(await looks._templates({})).toHaveLength(1);
  });
});
