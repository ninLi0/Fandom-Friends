import { describe, expect, test } from "bun:test";
import {
  ReviewerNotConfigured,
  ReviewingConcept,
  type ReviewingOptions,
  ReviewNotWaiting,
  ReviewRunning,
  type Run,
  RunNotRunning,
} from "../../src/concepts/Reviewing/Reviewing.ts";
import {
  type ReviewBatch,
  type ReviewEntry,
  type Reviewer,
  type ReviewFinding,
  ReviewProblem,
  type ReviewReference,
} from "../../src/moderation/reviewer.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

type Answer = (batch: ReviewBatch<string>) => ReviewFinding<string>[];

/** A reviewer that records each batch it is sent and answers with `answer`. */
function fakeReviewer(answer: Answer = () => []) {
  const batches: ReviewBatch<string>[] = [];
  const reviewer: Reviewer = {
    async review<Subject extends string>(batch: ReviewBatch<Subject>) {
      batches.push(batch as ReviewBatch<string>);
      return answer(batch as ReviewBatch<string>) as ReviewFinding<Subject>[];
    },
  };
  return { reviewer, batches };
}

/** A clock that stays put until a test moves it. */
function testClock() {
  let now = Date.UTC(2026, 11, 2, 12, 0);
  return { clock: () => new Date(now), advance: (ms: number) => (now += ms) };
}

function reviewing(reviewer: Reviewer | null, options: ReviewingOptions = {}) {
  return new ReviewingConcept<string>(database(), reviewer, options);
}

function entry(subject: string): ReviewEntry<string> {
  return { subject, key: `${subject}\u0000${subject}`, name: subject, kind: "fandom", otherNames: [], parents: [], source: null, qualifier: null };
}

const reference = (subject: string): ReviewReference<string> => ({ subject, name: subject, kind: "fandom" });

function finding(subject: string, other: string | null = null, kind = "merge"): ReviewFinding<string> {
  return { kind, subject, other, value: null, reason: `${subject} looks wrong.` };
}

/** Starts a run, begins it, and reviews the entries. */
async function reviewed(concept: ReviewingConcept<string>, entries: ReviewEntry<string>[], references: ReviewReference<string>[] = []) {
  const { run } = await concept.start({});
  await concept.begin({ run });
  await concept.review({ run, entries, references });
  return run;
}

describe("Reviewing principle", () => {
  test("a run sends the entries to the reviewer, keeps its findings, and remembers where it stopped", async () => {
    const { clock } = testClock();
    const { reviewer, batches } = fakeReviewer(() => [finding("bocchi", "bocchi-the-rock"), finding("frieren", null, "retire")]);
    const concept = reviewing(reviewer, { clock });
    expect(await concept._latest({})).toEqual([]);
    expect(await concept._resume({})).toEqual({ after: null });

    const { run } = await concept.start({});
    expect(await concept._running({})).toEqual([{ run }]);
    expect((await concept._latest({}))[0]).toMatchObject({ run, status: "RUNNING", reviewed: 0, found: 0 });
    expect(await concept.begin({ run })).toEqual({ run });

    const entries = [entry("bocchi"), entry("bocchi-the-rock"), entry("frieren")];
    expect(await concept.review({ run, entries, references: [reference("anime")] })).toEqual({ run });
    expect(batches).toEqual([{ entries, references: [reference("anime")], most: 25 }]);

    expect(await concept._findings({ run })).toEqual([finding("bocchi", "bocchi-the-rock"), finding("frieren", null, "retire")]);
    expect(await concept._latest({})).toEqual([{
      run, status: "FINISHED", startedAt: clock(), finishedAt: clock(), problem: null, reviewed: 3, found: 2,
    }]);
    expect(await concept._running({})).toEqual([]);
    expect(await concept._resume({})).toEqual({ after: entry("frieren").key });
  });

  test("a later run starts and is listed as the latest, while the earlier run keeps its findings", async () => {
    const { clock, advance } = testClock();
    const { reviewer } = fakeReviewer((batch) => [finding(batch.entries[0]!.subject, null, "retire")]);
    const concept = reviewing(reviewer, { clock });
    const first = await reviewed(concept, [entry("a"), entry("b")]);
    advance(60_000);
    const second = await reviewed(concept, [entry("c")]);

    expect((await concept._latest({}))[0]).toMatchObject({ run: second, found: 1 });
    expect(await concept._findings({ run: first })).toEqual([finding("a", null, "retire")]);
    expect(await concept._findings({ run: second })).toEqual([finding("c", null, "retire")]);
    expect(await concept._resume({})).toEqual({ after: entry("c").key });
  });
});

describe("Reviewing batches and limits", () => {
  test("entries go to the reviewer in batches, each told how many more findings it may return", async () => {
    const { reviewer, batches } = fakeReviewer((batch) => [finding(batch.entries[0]!.subject, null, "retire")]);
    const concept = reviewing(reviewer, { batchSize: 2, mostFindings: 10 });
    const entries = ["a", "b", "c", "d", "e"].map(entry);
    const run = await reviewed(concept, entries, [reference("anime")]);

    expect(batches.map(({ entries }) => entries.map(({ subject }) => subject))).toEqual([["a", "b"], ["c", "d"], ["e"]]);
    expect(batches.map(({ most }) => most)).toEqual([10, 9, 8]);
    expect(batches.every(({ references }) => references.length === 1)).toBe(true);
    expect((await concept._findings({ run })).map(({ subject }) => subject)).toEqual(["a", "c", "e"]);
    expect((await concept._latest({}))[0]).toMatchObject({ reviewed: 5, found: 3 });
  });

  test("a run stops asking once it holds the most findings it may keep, and remembers the last entry it reviewed", async () => {
    const { reviewer, batches } = fakeReviewer((batch) => batch.entries.map(({ subject }) => finding(subject, null, "retire")));
    const concept = reviewing(reviewer, { batchSize: 2, mostFindings: 3 });
    const run = await reviewed(concept, ["a", "b", "c", "d", "e", "f"].map(entry));

    // The first batch gives 2, the second may give only 1 more, and no third batch is sent.
    expect(batches.map(({ most }) => most)).toEqual([3, 1]);
    expect((await concept._findings({ run })).map(({ subject }) => subject)).toEqual(["a", "b", "c"]);
    expect((await concept._latest({}))[0]).toMatchObject({ status: "FINISHED", reviewed: 4, found: 3 });
    expect(await concept._resume({})).toEqual({ after: entry("d").key });
  });

  test("findings about entries outside the batch, pointing to unknown entries, or with bad text are dropped", async () => {
    const { reviewer } = fakeReviewer(() => [
      finding("a", "b"), // kept: both in the batch
      finding("a", "anime"), // kept: points to a reference
      finding("outside", null, "retire"), // dropped: not about an entry of this batch
      finding("a", "nowhere"), // dropped: points to an entry the review was not given
      { ...finding("b", null, "retire"), reason: "  " }, // dropped: no reason
      { ...finding("b", null, "retire"), reason: "r".repeat(301) }, // dropped: reason too long
      { ...finding("b", null, "rename"), value: "v".repeat(201) }, // dropped: value too long
      { ...finding("b", null, "rename"), kind: "" }, // dropped: no kind
      { ...finding("b", null, "rename"), value: "B" }, // kept
    ]);
    const concept = reviewing(reviewer);
    const run = await reviewed(concept, [entry("a"), entry("b")], [reference("anime")]);
    expect(await concept._findings({ run })).toEqual([finding("a", "b"), finding("a", "anime"), { ...finding("b", null, "rename"), value: "B" }]);
  });

  test("a run with no entries finishes at once without asking the reviewer", async () => {
    const { reviewer, batches } = fakeReviewer();
    const concept = reviewing(reviewer);
    const run = await reviewed(concept, []);
    expect(batches).toEqual([]);
    expect((await concept._latest({}))[0]).toMatchObject({ run, status: "FINISHED", reviewed: 0, found: 0 });
    expect(await concept._resume({})).toEqual({ after: null });
  });
});

describe("Reviewing failures", () => {
  test("a reviewer problem fails the run with its sentence, and keeps what earlier batches found", async () => {
    let calls = 0;
    const reviewer: Reviewer = {
      async review<Subject extends string>(batch: ReviewBatch<Subject>) {
        calls += 1;
        if (calls === 2) throw new ReviewProblem("Claude is overloaded right now. Try the review again later.");
        return [{ kind: "retire", subject: batch.entries[0]!.subject, other: null, value: null, reason: "Not a fandom." }];
      },
    };
    const concept = reviewing(reviewer, { batchSize: 2 });
    const run = await reviewed(concept, ["a", "b", "c", "d", "e"].map(entry));

    expect(calls).toBe(2);
    expect((await concept._latest({}))[0]).toMatchObject({
      status: "FAILED", problem: "Claude is overloaded right now. Try the review again later.", reviewed: 2, found: 1,
    });
    expect(await concept._findings({ run })).toHaveLength(1);
    // The next run starts after the last batch that was reviewed.
    expect(await concept._resume({})).toEqual({ after: entry("b").key });
    expect(await concept._running({})).toEqual([]);
  });

  test("any other error fails the run with a plain sentence that reveals nothing of the error", async () => {
    const reviewer: Reviewer = {
      async review() {
        throw new Error("socket hang up at 10.0.0.1 with key sk-secret");
      },
    };
    const concept = reviewing(reviewer);
    await reviewed(concept, [entry("a")]);
    const [latest] = await concept._latest({});
    expect(latest).toMatchObject({ status: "FAILED", problem: "The reviewer could not answer.", reviewed: 0 });
  });

  test("a run that stalled, for example because the server restarted, fails when the next run starts", async () => {
    const { clock, advance } = testClock();
    const { reviewer } = fakeReviewer();
    const concept = reviewing(reviewer, { clock, stalledAfterMs: 15 * 60_000 });
    const { run: stalled } = await concept.start({});

    advance(15 * 60_000 + 1);
    expect(await concept._running({})).toEqual([]);
    const { run } = await concept.start({});
    expect(run).not.toBe(stalled);
    const saved = await database().collection("reviewing.runs").findOne({ _id: stalled as never });
    expect(saved).toMatchObject({ status: "FAILED", problem: "The review stopped before it finished." });
    expect(saved).not.toHaveProperty("running");
    expect(await concept._running({})).toEqual([{ run }]);
  });

  test("a run still marked running past the stall time reads as failed from the latest run, before any new start", async () => {
    const { clock, advance } = testClock();
    const { reviewer } = fakeReviewer();
    const concept = reviewing(reviewer, { clock, stalledAfterMs: 15 * 60_000 });
    const { run } = await concept.start({});

    advance(15 * 60_000 - 1);
    expect((await concept._latest({}))[0]).toMatchObject({ run, status: "RUNNING", problem: null });
    advance(1);
    expect(await concept._latest({})).toEqual([{
      run, status: "FAILED", startedAt: expect.any(Date), finishedAt: null,
      problem: "The review stopped before it finished.", reviewed: 0, found: 0,
    }]);
    // Reading changes nothing: the next start still records the failure.
    const saved = await database().collection("reviewing.runs").findOne({ _id: run as never });
    expect(saved).toMatchObject({ status: "RUNNING", running: true });
  });
});

describe("Reviewing refusals", () => {
  test("starting with no reviewer set up is refused, and no run is saved", async () => {
    const concept = reviewing(null);
    const error = await refusal(() => concept.start({}));
    expect(error).toBeInstanceOf(ReviewerNotConfigured);
    expect(error.message).toBe("No reviewer is set up.");
    expect(await concept._latest({})).toEqual([]);
  });

  test("starting while a run is running is refused, also when both start at once", async () => {
    const { reviewer } = fakeReviewer();
    const concept = reviewing(reviewer);
    const { run } = await concept.start({});
    const error = await refusal(() => concept.start({}));
    expect(error).toBeInstanceOf(ReviewRunning);
    expect(error.message).toBe("A review is already running.");
    await concept.begin({ run });
    await concept.review({ run, entries: [], references: [] });

    const results = await Promise.allSettled([concept.start({}), concept.start({})]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(ReviewRunning);
  });

  test("a run begins only once, and an unknown or finished run cannot begin", async () => {
    const { reviewer } = fakeReviewer();
    const concept = reviewing(reviewer);
    const { run } = await concept.start({});
    await concept.begin({ run });
    const error = await refusal(() => concept.begin({ run }));
    expect(error).toBeInstanceOf(ReviewNotWaiting);
    expect(error.message).toBe("This review is not waiting to begin.");
    expect(await refusal(() => concept.begin({ run: "no-such-run" as Run }))).toBeInstanceOf(ReviewNotWaiting);
  });

  test("reviewing for a run that is not running is refused and asks the reviewer nothing", async () => {
    const { reviewer, batches } = fakeReviewer();
    const concept = reviewing(reviewer);
    const run = await reviewed(concept, [entry("a")]);
    const error = await refusal(() => concept.review({ run, entries: [entry("b")], references: [] }));
    expect(error).toBeInstanceOf(RunNotRunning);
    expect(error.message).toBe("This review is not running.");
    expect(await refusal(() => concept.review({ run: "no-such-run" as Run, entries: [], references: [] }))).toBeInstanceOf(RunNotRunning);
    expect(batches).toHaveLength(1);
  });
});
