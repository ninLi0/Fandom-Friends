import { describe, expect, test } from "bun:test";
import { Matching, NoChoice, NoMatch, NoPass, SelfMatch } from "../../src/concepts/Matching/Matching.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

async function markSeen(matching: Matching, input: { user: string; other: string }) {
  const row = (await matching._matches({ user: input.user })).find(row => row.other === input.other);
  return matching.markSeen({ ...input, notice: row?.notice ?? "missing" });
}

describe("Matching", () => {
  test("undoing Interested retracts the mutual match and invalidates old receipts and notices", async () => {
    const matching = new Matching(database());
    const alice = await matching.choose({ user: "alice", other: "bob", interested: true });
    await matching.choose({ user: "bob", other: "alice", interested: true });
    const original = (await matching._matches({ user: "bob" }))[0]!;
    await matching.markSeen({ user: "bob", other: "alice", notice: original.notice });
    expect(await refusal(() => matching.undoChoice({ user: "carol", choice: alice.choice }))).toBeInstanceOf(NoChoice);
    await matching.undoChoice({ user: "alice", choice: alice.choice });
    expect(await matching._matches({ user: "alice" })).toEqual([]);
    expect(await matching._matches({ user: "bob" })).toEqual([]);
    expect(await matching._reviewed({ user: "alice", other: "bob" })).toEqual([]);
    expect(await matching._reviewed({ user: "bob", other: "alice" })).toEqual([{ other: "alice" }]);
    const reconsidered = await matching.choose({ user: "alice", other: "bob", interested: true });
    expect(reconsidered.choice).not.toBe(alice.choice);
    expect(await refusal(() => matching.undoChoice({ user: "alice", choice: alice.choice }))).toBeInstanceOf(NoChoice);
    expect(await refusal(() => matching.markSeen({ user: "bob", other: "alice", notice: original.notice }))).toBeInstanceOf(NoMatch);
    const fresh = (await matching._matches({ user: "bob" }))[0]!;
    expect(fresh.notice).not.toBe(original.notice);
    expect(fresh.seen).toBe(false);
  });

  test("one undo action handles Pass too, with only one successful concurrent withdrawal", async () => {
    const matching = new Matching(database());
    const first = await matching.choose({ user: "alice", other: "bob", interested: false });
    const repeated = await matching.choose({ user: "alice", other: "bob", interested: true });
    expect(repeated.choice).toBe(first.choice);
    const outcomes = await Promise.allSettled([
      matching.undoChoice({ user: "alice", choice: first.choice }),
      matching.undoChoice({ user: "alice", choice: first.choice }),
    ]);
    expect(outcomes.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(await matching._reviewed({ user: "alice", other: "bob" })).toEqual([]);
  });

  test("forget removes all of an account's pairs without touching other people's matches", async () => {
    const matching = new Matching(database());
    for (const [user, other] of [["alice", "bob"], ["bob", "carol"], ["alice", "carol"]]) {
      await matching.choose({ user: user!, other: other!, interested: true });
      await matching.choose({ user: other!, other: user!, interested: true });
    }
    await matching.forget({ user: "alice" });
    await matching.forget({ user: "alice" });
    expect(await matching._matches({ user: "alice" })).toEqual([]);
    expect(await matching._matches({ user: "bob" })).toEqual([{ other: "carol", seen: false, notice: expect.any(String) }]);
    expect(await matching._reviewed({ user: "bob", other: "alice" })).toEqual([]);
  });

  test("seen state persists independently for each participant and repeated acknowledgements are harmless", async () => {
    const matching = new Matching(database());
    for (const other of ["bob", "carol"]) {
      await matching.choose({ user: "alice", other, interested: true });
      await matching.choose({ user: other, other: "alice", interested: true });
    }
    await markSeen(matching, { user: "alice", other: "bob" });
    await markSeen(matching, { user: "alice", other: "bob" });
    const restarted = new Matching(database());
    expect(await restarted._matches({ user: "alice" })).toEqual([{ other: "bob", seen: true, notice: expect.any(String) }, { other: "carol", seen: false, notice: expect.any(String) }]);
    expect(await restarted._matches({ user: "bob" })).toEqual([{ other: "alice", seen: false, notice: expect.any(String) }]);
    await Promise.all([
      markSeen(restarted, { user: "bob", other: "alice" }),
      markSeen(matching, { user: "alice", other: "bob" }),
    ]);
    await matching.choose({ user: "alice", other: "bob", interested: false });
    expect(await restarted._matches({ user: "bob" })).toEqual([{ other: "alice", seen: true, notice: expect.any(String) }]);
    expect(await restarted._matches({ user: "alice" })).toEqual([{ other: "bob", seen: true, notice: expect.any(String) }, { other: "carol", seen: false, notice: expect.any(String) }]);
  });

  test("unknown, one-sided, passed, and unrelated pairs cannot be marked seen", async () => {
    const matching = new Matching(database());
    expect(await refusal(() => markSeen(matching, { user: "alice", other: "bob" }))).toBeInstanceOf(NoMatch);
    await matching.choose({ user: "alice", other: "bob", interested: true });
    expect(await refusal(() => markSeen(matching, { user: "bob", other: "alice" }))).toBeInstanceOf(NoMatch);
    await matching.choose({ user: "bob", other: "alice", interested: false });
    expect(await refusal(() => markSeen(matching, { user: "alice", other: "bob" }))).toBeInstanceOf(NoMatch);
    await matching.undoPass({ user: "bob", other: "alice" });
    await matching.choose({ user: "bob", other: "alice", interested: true });
    expect(await refusal(() => markSeen(matching, { user: "carol", other: "bob" }))).toBeInstanceOf(NoMatch);
    expect(await matching._matches({ user: "alice" })).toEqual([{ other: "bob", seen: false, notice: expect.any(String) }]);
    expect(await matching._matches({ user: "bob" })).toEqual([{ other: "alice", seen: false, notice: expect.any(String) }]);
  });

  test("interest stays private until mutual, survives restart, and repeated choices preserve it", async () => {
    const matching = new Matching(database());
    await matching.choose({ user: "alice", other: "bob", interested: true });
    expect(await matching._matches({ user: "alice" })).toEqual([]);
    expect(await matching._matches({ user: "bob" })).toEqual([]);
    expect(await matching._reviewed({ user: "bob", other: "alice" })).toEqual([]);
    const restarted = new Matching(database());
    expect(await restarted._reviewed({ user: "alice", other: "bob" })).toEqual([{ other: "bob" }]);
    await restarted.choose({ user: "bob", other: "alice", interested: true });
    await matching.choose({ user: "alice", other: "bob", interested: false });
    expect(await matching._matches({ user: "alice" })).toEqual([{ other: "bob", seen: false, notice: expect.any(String) }]);
    expect(await matching._matches({ user: "bob" })).toEqual([{ other: "alice", seen: false, notice: expect.any(String) }]);
    expect(await matching._matches({ user: "carol" })).toEqual([]);
  });

  test("undo removes only the caller's Pass, allows reconsideration, and cannot erase interest", async () => {
    const matching = new Matching(database());
    await matching.choose({ user: "alice", other: "bob", interested: false });
    await matching.choose({ user: "bob", other: "alice", interested: true });
    await matching.choose({ user: "alice", other: "bob", interested: true });
    expect(await matching._matches({ user: "alice" })).toEqual([]);
    expect(await refusal(() => matching.undoPass({ user: "bob", other: "alice" }))).toBeInstanceOf(NoPass);
    await matching.undoPass({ user: "alice", other: "bob" });
    expect(await matching._reviewed({ user: "alice", other: "bob" })).toEqual([]);
    expect(await matching._reviewed({ user: "bob", other: "alice" })).toEqual([{ other: "alice" }]);
    expect(await refusal(() => matching.undoPass({ user: "alice", other: "bob" }))).toBeInstanceOf(NoPass);
    await matching.choose({ user: "alice", other: "bob", interested: true });
    expect(await matching._matches({ user: "alice" })).toEqual([{ other: "bob", seen: false, notice: expect.any(String) }]);
  });

  test("reverse-side undo is independent of another pair, and self-matching is refused", async () => {
    const matching = new Matching(database());
    await matching.choose({ user: "bob", other: "alice", interested: false });
    await matching.choose({ user: "bob", other: "carol", interested: false });
    await matching.undoPass({ user: "bob", other: "alice" });
    expect(await matching._reviewed({ user: "bob", other: "carol" })).toEqual([{ other: "carol" }]);
    expect(await matching._reviewed({ user: "bob", other: "alice" })).toEqual([]);
    expect(await refusal(() => matching.choose({ user: "alice", other: "alice", interested: true }))).toBeInstanceOf(SelfMatch);
    expect(await matching._reviewed({ user: "alice", other: "alice" })).toEqual([]);
  });

  test("simultaneous interests produce exactly one match per person", async () => {
    const matching = new Matching(database());
    await Promise.all([
      matching.choose({ user: "alice", other: "bob", interested: true }),
      matching.choose({ user: "bob", other: "alice", interested: true }),
      matching.choose({ user: "alice", other: "bob", interested: true }),
    ]);
    expect(await matching._matches({ user: "alice" })).toEqual([{ other: "bob", seen: false, notice: expect.any(String) }]);
    expect(await matching._matches({ user: "bob" })).toEqual([{ other: "alice", seen: false, notice: expect.any(String) }]);
  });
});
