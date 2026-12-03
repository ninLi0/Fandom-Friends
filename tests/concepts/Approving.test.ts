import { describe, expect, test } from "bun:test";
import {
  ApprovingConcept,
  InvalidProposal,
  type Proposal,
  ProposalDecided,
  ProposalNotFound,
} from "../../src/concepts/Approving/Approving.ts";
import { refusal, useTestDatabase } from "../support/database.ts";

const database = useTestDatabase();

/** An Approving concept whose clock moves one minute each time it is read, so proposals have a clear order. */
function approving() {
  let minute = 0;
  const clock = () => new Date(Date.UTC(2026, 11, 2, 12, minute++));
  return new ApprovingConcept<string, string>(database(), "Approving", clock);
}

const merge = { kind: "merge", subject: "frieren-anime", other: "frieren", reason: "Both name the same anime." };

describe("Approving principle", () => {
  test("a proposal waits for a decision; once accepted it leaves the pending list and keeps who decided", async () => {
    const concept = approving();
    const { proposal } = await concept.propose(merge);
    expect(await concept._pending({})).toEqual([{
      proposal,
      kind: "merge",
      subject: "frieren-anime",
      other: "frieren",
      value: null,
      reason: "Both name the same anime.",
      proposedAt: new Date(Date.UTC(2026, 11, 2, 12, 0)),
    }]);
    expect(await concept._get({ proposal })).toEqual([{
      kind: "merge", subject: "frieren-anime", other: "frieren", value: null, reason: "Both name the same anime.", status: "PENDING",
    }]);

    expect(await concept.accept({ proposal, by: "mika" })).toEqual({ proposal });
    expect(await concept._pending({})).toEqual([]);
    expect((await concept._get({ proposal }))[0]?.status).toBe("ACCEPTED");
    const saved = await database().collection("approving.proposals").findOne({ _id: proposal as never });
    expect(saved).toMatchObject({ status: "ACCEPTED", decidedBy: "mika", decidedAt: new Date(Date.UTC(2026, 11, 2, 12, 1)) });
  });

  test("a dismissed proposal is kept, so the same change can be recognized later", async () => {
    const concept = approving();
    const { proposal } = await concept.propose({ kind: "rename", subject: "frieren", value: "Frieren", reason: "Capital letter." });
    await concept.dismiss({ proposal, by: "mika" });
    expect(await concept._pending({})).toEqual([]);
    expect(await concept._alike({ kind: "rename", subject: "frieren", other: null, value: "Frieren" })).toEqual([
      { proposal, status: "DISMISSED" },
    ]);
    expect(await concept._alike({ kind: "rename", subject: "frieren", other: null, value: "FRIEREN" })).toEqual([]);
  });

  test("pending proposals are listed oldest first", async () => {
    const concept = approving();
    const first = await concept.propose({ kind: "retire", subject: "zzz", reason: "Not a fandom." });
    const second = await concept.propose({ kind: "retire", subject: "aaa", reason: "Not a fandom either." });
    expect((await concept._pending({})).map(({ proposal }) => proposal)).toEqual([first.proposal, second.proposal]);
  });
});

describe("Approving keeps one pending copy of each change", () => {
  test("proposing the same change again returns the pending proposal instead of a second one", async () => {
    const concept = approving();
    const first = await concept.propose(merge);
    const again = await concept.propose({ ...merge, reason: "A different reason for the same change." });
    expect(again).toEqual(first);
    expect(await concept._pending({})).toHaveLength(1);
  });

  test("proposing the same change at the same moment still saves one copy", async () => {
    const concept = approving();
    const answers = await Promise.all([concept.propose(merge), concept.propose(merge), concept.propose(merge)]);
    expect(new Set(answers.map(({ proposal }) => proposal)).size).toBe(1);
    expect(await concept._pending({})).toHaveLength(1);
  });

  test("a change that differs in kind, subject, other, or value is a different proposal", async () => {
    const concept = approving();
    await concept.propose(merge);
    await concept.propose({ ...merge, kind: "move" });
    await concept.propose({ ...merge, subject: "frieren-manga" });
    await concept.propose({ ...merge, other: "sousou-no-frieren" });
    await concept.propose({ ...merge, value: "Frieren" });
    expect(await concept._pending({})).toHaveLength(5);
  });

  test("once decided, the same change can be proposed again as a new proposal", async () => {
    const concept = approving();
    const first = await concept.propose(merge);
    await concept.dismiss({ proposal: first.proposal, by: "mika" });
    const second = await concept.propose(merge);
    expect(second.proposal).not.toBe(first.proposal);
    expect((await concept._alike({ ...merge, value: null })).map(({ status }) => status)).toEqual(["DISMISSED", "PENDING"]);
  });
});

describe("Approving refusals", () => {
  test("a proposal without a kind or a reason, or with one too long, is refused and nothing is saved", async () => {
    const concept = approving();
    const cases = [
      { ...merge, kind: " " },
      { ...merge, kind: "k".repeat(41) },
      { ...merge, reason: "" },
      { ...merge, reason: "r".repeat(301) },
      { ...merge, value: "v".repeat(201) },
    ];
    for (const proposal of cases) {
      const error = await refusal(() => concept.propose(proposal));
      expect(error).toBeInstanceOf(InvalidProposal);
      expect(error.message).toBe("A proposal needs a kind and a reason, each of a reasonable length.");
    }
    expect(await concept._pending({})).toEqual([]);
  });

  test("deciding an unknown proposal is refused", async () => {
    const concept = approving();
    const unknown = "no-such-proposal" as Proposal;
    const error = await refusal(() => concept.accept({ proposal: unknown, by: "mika" }));
    expect(error).toBeInstanceOf(ProposalNotFound);
    expect(error.message).toBe("There is no such proposal.");
    expect(await refusal(() => concept.dismiss({ proposal: unknown, by: "mika" }))).toBeInstanceOf(ProposalNotFound);
    expect(await concept._get({ proposal: unknown })).toEqual([]);
  });

  test("a proposal can be decided only once, and the first decision stands", async () => {
    const concept = approving();
    const { proposal } = await concept.propose(merge);
    await concept.accept({ proposal, by: "mika" });
    const error = await refusal(() => concept.dismiss({ proposal, by: "zoe" }));
    expect(error).toBeInstanceOf(ProposalDecided);
    expect(error.message).toBe("This proposal has already been decided.");
    expect(await refusal(() => concept.accept({ proposal, by: "zoe" }))).toBeInstanceOf(ProposalDecided);
    const saved = await database().collection("approving.proposals").findOne({ _id: proposal as never });
    expect(saved).toMatchObject({ status: "ACCEPTED", decidedBy: "mika" });
  });

  test("two moderators deciding at once: one decision is kept, the other is refused", async () => {
    const concept = approving();
    const { proposal } = await concept.propose(merge);
    const results = await Promise.allSettled([
      concept.accept({ proposal, by: "mika" }),
      concept.dismiss({ proposal, by: "zoe" }),
    ]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
    expect(rejected?.reason).toBeInstanceOf(ProposalDecided);
  });
});
