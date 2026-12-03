/**
 * Suggestions over HTTP: a tag review with a fake reviewer, and accepting or dismissing what it suggests.
 * No test here calls Claude; the reviewer answers what each test tells it to.
 */
import { describe, expect, test } from "bun:test";
import type { ReviewBatch, ReviewFinding } from "../../src/moderation/reviewer.ts";
import { tagNames } from "../support/app.ts";
import { useTestDatabase } from "../support/database.ts";
import { fakeReviewer, startModeratedApp, subjectCalled } from "../support/moderation.ts";

const database = useTestDatabase();

type App = Awaited<ReturnType<typeof startModeratedApp>>;

/** A finding written by name, turned into identities from the batch the reviewer received. */
function finding(batch: ReviewBatch<string>, kind: string, subject: string, other: string | null, value: string | null, reason = `Because ${subject} needs it.`): ReviewFinding<string> {
  return { kind, subject: subjectCalled(batch, subject), other: other === null ? null : subjectCalled(batch, other), value, reason };
}

/** Starts a review over HTTP and waits for it, and the suggestions it makes, to finish. */
async function review(app: App) {
  const started = await app.mika("/moderation/review");
  expect(started.status).toBe(200);
  await app.runtime.application.whenIdle();
  return started.body.run as string;
}

async function suggestions(app: App) {
  const { status, body } = await app.mika("/moderation/suggestions/list");
  expect(status).toBe(200);
  return body as { suggestions: Array<Record<string, any>>; review: Record<string, any> | null };
}

/** The kinds of the pending suggestions. One review's suggestions can share a time, so their order is not fixed. */
async function pendingKinds(app: App) {
  return (await suggestions(app)).suggestions.map(({ kind }) => kind as string).sort();
}

const outdated = "This suggestion no longer fits: a tag it names is gone or is no longer a main tag, or the tag's parents changed since it was made. Dismiss the suggestion.";

/** What the page sends to accept a suggestion: its identity and the change it shows. */
function acceptance({ suggestion, kind, subject, other, value }: Record<string, any>) {
  return { suggestion, kind, subject, other, value };
}

describe("a tag review", () => {
  test("is refused in plain words when the server has no reviewer", async () => {
    const app = await startModeratedApp(database());
    const answer = await app.mika("/moderation/review");
    expect(answer.status).toBe(409);
    expect(answer.body).toEqual({
      error: "CONFLICT",
      code: "REVIEWER_NOT_CONFIGURED",
      detail: "Tag review with Claude is not set up on this server: it has no ANTHROPIC_API_KEY.",
    });
    expect(await suggestions(app)).toEqual({ suggestions: [], review: null });
  });

  test("turns good findings into pending suggestions, with the names of their tags", async () => {
    const reviewer = fakeReviewer((batch) => [
      finding(batch, "rename", "Episode discussions", null, "Episode Discussions", "Other interests are capitalized like titles."),
      finding(batch, "name", "Frieren", null, "Frieren: Beyond Journey's End", "This is the official English title."),
    ]);
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    await review(app);

    const { suggestions: listed, review: latest } = await suggestions(app);
    expect(latest).toEqual({
      status: "FINISHED", startedAt: expect.any(String), finishedAt: expect.any(String), problem: null, reviewed: 8, found: 2,
    });
    expect([...listed].sort((left, right) => (left.kind < right.kind ? -1 : 1))).toEqual([
      {
        suggestion: expect.any(String), kind: "name", subject: await app.tag("Frieren"), subjectName: "Frieren",
        other: null, otherName: null, value: "Frieren: Beyond Journey's End", reason: "This is the official English title.",
        proposedAt: expect.any(String),
      },
      {
        suggestion: expect.any(String), kind: "rename", subject: await app.tag("Episode discussions"), subjectName: "Episode discussions",
        other: null, otherName: null, value: "Episode Discussions", reason: "Other interests are capitalized like titles.",
        proposedAt: expect.any(String),
      },
    ]);
  });

  test("sends only main tags with their names, kinds, parents, and sources: nothing about people", async () => {
    const reviewer = fakeReviewer();
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    const started = await app.olive("/bios/start", { name: "Olive's private bio name" });
    await app.olive("/bios/details", { bio: started.body.bio, displayName: "Olive Display", note: "A note about me" });
    await app.olive("/bios/tags/add", { bio: started.body.bio, tag: await app.tag("Fern") });
    await app.olive("/sharing/claim", { handle: "olive-handle" });
    await review(app);

    expect(reviewer.batches).toHaveLength(1);
    const [batch] = reviewer.batches;
    expect(batch!.entries.map(({ name }) => name)).toEqual([
      "Dungeon Meshi", "Episode discussions", "Fern", "Fern/Stark", "Frieren", "Interests", "Sketch swaps", "Stark",
    ]);
    expect(batch!.entries.find(({ name }) => name === "Fern/Stark")).toEqual({
      subject: await app.tag("Fern/Stark"), key: expect.any(String), name: "Fern/Stark", kind: "pairing",
      otherNames: ["Fern × Stark"], parents: [await app.tag("Fern"), await app.tag("Stark")].sort(), source: null, qualifier: null,
    });
    const sent = JSON.stringify(reviewer.batches);
    for (const private_ of ["olive", "Olive", "A note about me", "olive-handle", "mod-mika", started.body.bio]) {
      expect(sent.includes(private_)).toBe(false);
    }
  });

  test("drops findings about unknown tags, findings that change nothing, and repeats", async () => {
    const reviewer = fakeReviewer((batch) => [
      { kind: "retire", subject: "no-such-tag", other: null, value: null, reason: "Unknown." },
      { kind: "merge", subject: subjectCalled(batch, "Fern"), other: "no-such-tag", value: null, reason: "Unknown target." },
      finding(batch, "rename", "Fern", null, "Fern", "The same name."),
      finding(batch, "name", "Frieren", null, "Sousou no Frieren", "Already its other name."),
      finding(batch, "rename", "Stark", null, "Fern", "Another tag has this name."),
      finding(batch, "merge", "Fern", "Frieren", null, "A character is not the same as a fandom."),
      finding(batch, "move", "Fern/Stark", "Dungeon Meshi", null, "Pairings are not moved."),
      finding(batch, "move", "Fern", "Frieren", null, "Fern is already there."),
      finding(batch, "move", "Frieren", "Fern", null, "That would be a loop."),
      finding(batch, "place", "Fern", "Frieren", null, "Fern is already under Frieren."),
      finding(batch, "frobnicate", "Fern", null, null, "Not a change."),
      finding(batch, "retire", "Frieren", null, null, "Fern and Stark lie under it, so it cannot be retired."),
      finding(batch, "retire", "Episode discussions", null, null, ""),
      finding(batch, "retire", "Episode discussions", null, null, "A test entry."),
    ]);
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    await review(app);
    const { suggestions: listed, review: latest } = await suggestions(app);
    expect(listed.map(({ kind, subjectName, reason }) => [kind, subjectName, reason])).toEqual([["retire", "Episode discussions", "A test entry."]]);
    // The review kept what named its tags; the suggestions kept only what still makes sense.
    expect(latest!.found).toBe(11);

    // A second review finds the same thing again: it is pending already, so nothing is added.
    await review(app);
    expect((await suggestions(app)).suggestions).toHaveLength(1);
  });

  test("answers before the reviewer finishes, and refuses a second review while one runs", async () => {
    let release = () => {};
    const waiting = new Promise<void>((resolve) => { release = resolve; });
    const reviewer = fakeReviewer(async (batch) => {
      await waiting;
      return [finding(batch, "retire", "Episode discussions", null, null, "A test entry.")];
    });
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    const started = await app.mika("/moderation/review");
    expect(started).toMatchObject({ status: 200, body: { run: expect.any(String) } });
    expect((await suggestions(app)).review).toMatchObject({ status: "RUNNING", reviewed: 0, found: 0 });
    const again = await app.mika("/moderation/review");
    expect(again.status).toBe(409);
    expect(again.body.code).toBe("REVIEW_RUNNING");

    release();
    await app.runtime.application.whenIdle();
    const { suggestions: listed, review: latest } = await suggestions(app);
    expect(latest).toMatchObject({ status: "FINISHED", found: 1 });
    expect(listed).toHaveLength(1);
  });

  test("a reviewer that fails leaves a failed review with the problem, and changes nothing", async () => {
    const { ReviewProblem } = await import("../../src/moderation/reviewer.ts");
    const reviewer = fakeReviewer(() => { throw new ReviewProblem("Claude could not be reached."); });
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    await review(app);
    expect(await suggestions(app)).toEqual({
      suggestions: [],
      review: { status: "FAILED", startedAt: expect.any(String), finishedAt: expect.any(String), problem: "Claude could not be reached.", reviewed: 0, found: 0 },
    });
  });
});

describe("deciding on a suggestion", () => {
  /** An app whose review suggested one change of each kind. */
  async function withSuggestions() {
    const reviewer = fakeReviewer((batch) => [
      finding(batch, "merge", "Stark", "Fern", null, "Duplicate characters."),
      finding(batch, "name", "Dungeon Meshi", null, "Dunmeshi", "A common short name."),
      finding(batch, "move", "Fern", "Dungeon Meshi", null, "Fern belongs here in this test."),
      finding(batch, "rename", "Episode discussions", null, "Episode Discussions", "Title case."),
      finding(batch, "retire", "Sketch swaps", null, null, "Not used."),
    ]);
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    const bio = (await app.olive("/bios/start", { name: "Olive's bio" })).body.bio as string;
    await app.olive("/bios/tags/add", { bio, tag: await app.tag("Stark") });
    await app.olive("/bios/tags/add", { bio, tag: await app.tag("Sketch swaps") });
    await review(app);
    const listed = (await suggestions(app)).suggestions;
    const of = (kind: string) => listed.find((suggestion) => suggestion.kind === kind)!;
    return { app, bio, of };
  }

  test("accepting each kind makes the change, as the hand-made change would, and records who accepted it", async () => {
    const { app, bio, of } = await withSuggestions();
    for (const kind of ["merge", "name", "move", "rename", "retire"]) {
      const answer = await app.mika("/moderation/suggestions/accept", acceptance(of(kind)));
      expect({ kind, status: answer.status, body: answer.body }).toEqual({ kind, status: 200, body: { suggestion: of(kind).suggestion } });
    }
    expect((await suggestions(app)).suggestions).toEqual([]);

    // Merge: the bio's Stark is now Fern, and Stark is another name of Fern.
    expect(tagNames((await app.olive("/bios/view", { bio })).body.card)).toEqual(["Fern"]);
    expect((await app.visitor("/tags/suggest", { text: "Stark", limit: 5 })).body.tags[0]).toMatchObject({ name: "Stark", mainName: "Fern" });
    // Another name, a move, a rename, and a retirement.
    expect((await app.visitor("/tags/suggest", { text: "Dunmeshi" })).body.tags[0]).toMatchObject({ mainName: "Dungeon Meshi" });
    const fern = await app.mika("/moderation/tags/list", { text: "Fern", offset: 0 });
    expect(fern.body.tags.find(({ name }: { name: string }) => name === "Fern").parents.map(({ name }: { name: string }) => name)).toEqual(["Dungeon Meshi"]);
    expect((await app.visitor("/tags/suggest", { text: "Episode" })).body.tags.map(({ name }: { name: string }) => name)).toEqual(["Episode Discussions"]);
    expect((await app.visitor("/tags/suggest", { text: "Sketch" })).body.tags).toEqual([]);

    const decided = await app.runtime.instances.Approving._get({ proposal: of("retire").suggestion });
    expect(decided).toEqual([expect.objectContaining({ status: "ACCEPTED" })]);
    const stored = await database().collection("approving.proposals").findOne({ _id: of("retire").suggestion });
    expect(stored).toMatchObject({ decidedBy: "mod-mika", decidedAt: expect.any(Date) });

    // Accepting again is refused, in the moderator's words.
    const again = await app.mika("/moderation/suggestions/accept", acceptance(of("rename")));
    expect(again.status).toBe(409);
    expect(again.body).toEqual({ error: "CONFLICT", code: "PROPOSAL_DECIDED", detail: "This suggestion has already been accepted or dismissed." });
  });

  test("dismissing records the decision, and a dismissed suggestion is not suggested again", async () => {
    const { app, of } = await withSuggestions();
    expect(await app.mika("/moderation/suggestions/dismiss", { suggestion: of("retire").suggestion }))
      .toMatchObject({ status: 200, body: { suggestion: of("retire").suggestion } });
    expect(await pendingKinds(app)).toEqual(["merge", "move", "name", "rename"]);
    expect((await app.visitor("/tags/suggest", { text: "Sketch" })).body.tags).toHaveLength(1);
    const stored = await database().collection("approving.proposals").findOne({ _id: of("retire").suggestion });
    expect(stored).toMatchObject({ status: "DISMISSED", decidedBy: "mod-mika" });

    await review(app);
    expect(await pendingKinds(app)).toEqual(["merge", "move", "name", "rename"]);
    expect((await app.mika("/moderation/suggestions/dismiss", { suggestion: of("retire").suggestion })).body.code).toBe("PROPOSAL_DECIDED");
    expect((await app.mika("/moderation/suggestions/accept", acceptance(of("retire")))).body.code).toBe("PROPOSAL_DECIDED");
  });

  test("a retirement is refused while the tag has tags under it, and stays pending until they are moved", async () => {
    const { app, of } = await withSuggestions();
    // Since the review, a tag was placed under the one it suggests retiring.
    const sketch = await app.tag("Sketch swaps");
    expect((await app.mika("/moderation/tags/parents/add", { tag: await app.tag("Episode discussions"), parent: sketch })).status).toBe(200);
    const refused = await app.mika("/moderation/suggestions/accept", acceptance(of("retire")));
    expect(refused).toEqual({
      status: 409,
      body: { error: "CONFLICT", code: "TAG_HAS_MEMBERS", detail: "This tag still has tags under it. Move those tags under another tag, or retire them, first." },
    });
    expect(await pendingKinds(app)).toEqual(["merge", "move", "name", "rename", "retire"]);
    expect((await app.visitor("/tags/suggest", { text: "Sketch" })).body.tags).toHaveLength(1);

    expect((await app.mika("/moderation/tags/parents/remove", { tag: await app.tag("Episode discussions"), parent: sketch })).status).toBe(200);
    expect((await app.mika("/moderation/suggestions/accept", acceptance(of("retire")))).status).toBe(200);
    expect((await app.visitor("/tags/suggest", { text: "Sketch" })).body.tags).toEqual([]);
  });

  test("a move is refused once the tag has more than one parent, and takes no parent away", async () => {
    const reviewer = fakeReviewer((batch) => [
      finding(batch, "move", "Fern", "Dungeon Meshi", null, "Fern belongs under Dungeon Meshi in this test."),
      finding(batch, "move", "Stark", "Dungeon Meshi", null, "Stark too."),
    ]);
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    await review(app);
    const listed = (await suggestions(app)).suggestions;
    const of = (name: string) => listed.find(({ subjectName }) => subjectName === name)!;
    const parentsOf = async (name: string) => {
      const { body } = await app.mika("/moderation/tags/list", { text: name, offset: 0 });
      return body.tags.find((tag: { name: string }) => tag.name === name).parents.map(({ name: parent }: { name: string }) => parent);
    };
    const refusedWithNothingChanged = async (name: string, parents: string[]) => {
      const answer = await app.mika("/moderation/suggestions/accept", acceptance(of(name)));
      expect(answer).toEqual({ status: 404, body: { error: "NOT_FOUND", code: "SUGGESTION_OUTDATED", detail: outdated } });
      expect(await parentsOf(name)).toEqual(parents);
    };

    // Since the review, Fern was placed under the target as well: she already lies there, with her old parent.
    expect((await app.mika("/moderation/tags/parents/add", { tag: of("Fern").subject, parent: of("Fern").other })).status).toBe(200);
    await refusedWithNothingChanged("Fern", ["Dungeon Meshi", "Frieren"]);
    // Stark gained a different second parent: a move would take away both.
    expect((await app.mika("/moderation/tags/parents/add", { tag: of("Stark").subject, parent: await app.tag("Interests") })).status).toBe(200);
    await refusedWithNothingChanged("Stark", ["Frieren", "Interests"]);
    // Both stay pending, so the moderator can dismiss them.
    expect(await pendingKinds(app)).toEqual(["move", "move"]);
  });

  test("accepting a place adds the parent and keeps the one the tag had", async () => {
    const reviewer = fakeReviewer((batch) => [
      finding(batch, "place", "Fern", "Dungeon Meshi", null, "Fern is in both works in this test."),
      finding(batch, "place", "Stark", "Dungeon Meshi", null, "Stark is too."),
    ]);
    const app = await startModeratedApp(database(), { tagReviewer: reviewer });
    await review(app);
    const listed = (await suggestions(app)).suggestions;
    expect(listed.map(({ kind, subjectName, otherName }) => [kind, subjectName, otherName]).sort())
      .toEqual([["place", "Fern", "Dungeon Meshi"], ["place", "Stark", "Dungeon Meshi"]]);
    const parentsOf = async (name: string) => {
      const { body } = await app.mika("/moderation/tags/list", { text: name, offset: 0 });
      return body.tags.find((tag: { name: string }) => tag.name === name).parents.map(({ name: parent }: { name: string }) => parent);
    };

    const fern = listed.find(({ subjectName }) => subjectName === "Fern")!;
    expect(await app.mika("/moderation/suggestions/accept", acceptance(fern))).toEqual({ status: 200, body: { suggestion: fern.suggestion } });
    expect(await parentsOf("Fern")).toEqual(["Dungeon Meshi", "Frieren"]);
    expect((await app.mika("/moderation/tags/list", { text: "Fern", offset: 0 })).body.tags.find(({ name }: { name: string }) => name === "Fern").kind)
      .toBe("character");
    const stored = await database().collection("approving.proposals").findOne({ _id: fern.suggestion });
    expect(stored).toMatchObject({ status: "ACCEPTED", decidedBy: "mod-mika" });

    // Stark was placed there by hand in the meantime: the place is refused and the suggestion stays pending.
    const stark = listed.find(({ subjectName }) => subjectName === "Stark")!;
    expect((await app.mika("/moderation/tags/parents/add", { tag: stark.subject, parent: stark.other })).status).toBe(200);
    expect((await app.mika("/moderation/suggestions/accept", acceptance(stark))).body.code).toBe("GROUP_ALREADY_PLACED");
    expect(await pendingKinds(app)).toEqual(["place"]);
    expect(await parentsOf("Stark")).toEqual(["Dungeon Meshi", "Frieren"]);
  });

  test("a suggestion that is unknown, changed, or about a tag now gone is refused and stays as it was", async () => {
    const { app, of } = await withSuggestions();
    const unknown = await app.mika("/moderation/suggestions/accept", { ...acceptance(of("retire")), suggestion: "no-such-suggestion" });
    expect(unknown).toMatchObject({ status: 404, body: { code: "PROPOSAL_NOT_FOUND", detail: "There is no such suggestion." } });
    expect((await app.mika("/moderation/suggestions/dismiss", { suggestion: "no-such-suggestion" })).body.code).toBe("PROPOSAL_NOT_FOUND");

    // The page must send the change it showed; a different one is not accepted under this suggestion.
    const changed = await app.mika("/moderation/suggestions/accept", { ...acceptance(of("rename")), value: "EPISODE DISCUSSIONS" });
    expect(changed).toMatchObject({ status: 404, body: { code: "PROPOSAL_NOT_FOUND" } });
    expect((await app.visitor("/tags/suggest", { text: "Episode" })).body.tags.map(({ name }: { name: string }) => name)).toEqual(["Episode discussions"]);

    // A tag the suggestion names was retired by hand in the meantime, after the pairing under it.
    expect((await app.mika("/moderation/tags/retire", { tag: await app.tag("Fern/Stark") })).status).toBe(200);
    expect((await app.mika("/moderation/tags/retire", { tag: await app.tag("Fern") })).status).toBe(200);
    for (const kind of ["merge", "move"]) {
      const gone = await app.mika("/moderation/suggestions/accept", acceptance(of(kind)));
      expect({ kind, status: gone.status, code: gone.body.code }).toEqual({ kind, status: 404, code: "SUGGESTION_OUTDATED" });
      expect(gone.body.detail).toBe(outdated);
    }
    // The name was given to another tag in the meantime.
    await app.mika("/moderation/tags/names/add", { tag: await app.tag("Frieren"), name: "Dunmeshi" });
    const taken = await app.mika("/moderation/suggestions/accept", acceptance(of("name")));
    expect(taken).toMatchObject({ status: 409, body: { code: "TAG_NAME_TAKEN" } });
    // A rename that is refused when accepted leaves the suggestion pending. (A rename to this name would be
    // refused itself, so the clashing tag is made directly.)
    await app.runtime.instances.Tagging.define({ name: "EPISODE DISCUSSIONS" });
    const refused = await app.mika("/moderation/suggestions/accept", acceptance(of("rename")));
    expect(refused).toMatchObject({ status: 409, body: { code: "TAG_NAME_TAKEN" } });

    const pending = (await suggestions(app)).suggestions;
    expect(await pendingKinds(app)).toEqual(["merge", "move", "name", "rename", "retire"]);
    // The list still shows a suggestion whose tag is gone, with no name, so it can be dismissed.
    expect(pending.find(({ kind }) => kind === "move")).toMatchObject({ subjectName: null, otherName: "Dungeon Meshi" });
  });
});
