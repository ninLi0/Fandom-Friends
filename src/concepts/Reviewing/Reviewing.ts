import type { Collection, Db } from "mongodb";
import { ReviewProblem, type ReviewEntry, type Reviewer, type ReviewFinding, type ReviewReference } from "../../moderation/reviewer.ts";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class ReviewerNotConfigured extends Error {}
export class ReviewRunning extends Error {}
export class RunNotRunning extends Error {}
export class ReviewNotWaiting extends Error {}

export type Run = string & { readonly __brand: "Run" };
export type RunStatus = "RUNNING" | "FINISHED" | "FAILED";

interface RunDocument {
  _id: Run;
  startedAt: Date;
  status: RunStatus;
  finishedAt?: Date;
  problem?: string;
  reviewed: number;
  through?: string;
  begun: boolean;
  /** Present only while the run is running. Its unique index allows one running run. */
  running?: true;
}

interface FindingDocument<Subject extends string> extends ReviewFinding<Subject> {
  run: Run;
  order: number;
}

export interface ReviewingOptions {
  name?: string;
  clock?: () => Date;
  /** Entries sent to the reviewer in one request. */
  batchSize?: number;
  /** The most findings one run keeps. */
  mostFindings?: number;
  /** A run still running after this long is taken to have stopped, for example when the server restarted. */
  stalledAfterMs?: number;
  freshID?: () => string;
}

/** The problem a run that stalled is given. */
const STOPPED = "The review stopped before it finished.";

function acceptableFinding(finding: ReviewFinding<string>): boolean {
  const { kind, reason, value } = finding;
  return kind.trim() !== "" && kind.length <= 40 && reason.trim() !== "" && reason.length <= 300 &&
    (value === null || value.length <= 200);
}

/** Has an outside reviewer read a list of entries and point out what may need fixing, without changing anything. */
export class ReviewingConcept<Subject extends string = string> {
  private readonly runs: Collection<RunDocument>;
  private readonly findings: Collection<FindingDocument<Subject>>;
  private readonly clock: () => Date;
  private readonly batchSize: number;
  private readonly mostFindings: number;
  private readonly stalledAfterMs: number;
  private readonly freshID: () => string;
  private indexes: Promise<unknown> | undefined;

  constructor(database: Db, private readonly reviewer: Reviewer | null, {
    name = "Reviewing",
    clock = () => new Date(),
    batchSize = 150,
    mostFindings = 25,
    stalledAfterMs = 15 * 60_000,
    freshID = () => crypto.randomUUID(),
  }: ReviewingOptions = {}) {
    this.runs = database.collection(`${name.toLowerCase()}.runs`);
    this.findings = database.collection(`${name.toLowerCase()}.findings`);
    this.clock = clock;
    this.batchSize = batchSize;
    this.mostFindings = mostFindings;
    this.stalledAfterMs = stalledAfterMs;
    this.freshID = freshID;
  }

  /** Creates the indexes once. If creating them fails, the next action tries again. */
  #ready() {
    this.indexes ??= Promise.all([
      this.runs.createIndex({ running: 1 }, { unique: true, partialFilterExpression: { running: { $exists: true } } }),
      this.runs.createIndex({ startedAt: -1 }),
      this.findings.createIndex({ run: 1, order: 1 }),
    ]).catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    return this.indexes;
  }

  async start(_: Record<string, never>) {
    if (this.reviewer === null) throw new ReviewerNotConfigured("No reviewer is set up.");
    await this.#ready();
    const now = this.clock();
    await this.runs.updateMany(
      { running: true, startedAt: { $lte: new Date(now.getTime() - this.stalledAfterMs) } },
      { $set: { status: "FAILED", finishedAt: now, problem: STOPPED }, $unset: { running: "" } },
    );
    const run = this.freshID() as Run;
    try {
      await this.runs.insertOne({ _id: run, startedAt: now, status: "RUNNING", reviewed: 0, begun: false, running: true });
    } catch (error) {
      if (isDuplicateKey(error)) throw new ReviewRunning("A review is already running.");
      throw error;
    }
    return { run };
  }

  /** Marks the run as begun, so a second call cannot begin it twice. */
  async begin({ run }: { run: Run }) {
    const begun = await this.runs.updateOne({ _id: run, running: true, begun: false }, { $set: { begun: true } });
    if (begun.matchedCount === 0) throw new ReviewNotWaiting("This review is not waiting to begin.");
    return { run };
  }

  async review({ run, entries, references }: { run: Run; entries: ReviewEntry<Subject>[]; references: ReviewReference<Subject>[] }) {
    if ((await this.runs.countDocuments({ _id: run, running: true }, { limit: 1 })) === 0) {
      throw new RunNotRunning("This review is not running.");
    }
    const referenced = new Set<string>(references.map(({ subject }) => subject));
    let kept = 0;
    let reviewed = 0;
    let through: string | undefined;
    let problem: string | undefined;

    for (let start = 0; start < entries.length && kept < this.mostFindings; start += this.batchSize) {
      const batch = entries.slice(start, start + this.batchSize);
      const most = this.mostFindings - kept;
      let found: ReviewFinding<Subject>[];
      try {
        if (this.reviewer === null) throw new ReviewProblem("No reviewer is set up.");
        found = await this.reviewer.review({ entries: batch, references, most });
      } catch (error) {
        problem = error instanceof ReviewProblem ? error.message : "The reviewer could not answer.";
        break;
      }
      // A finding must be about an entry of this batch, and may point only to entries the review was given.
      const inBatch = new Set<string>(batch.map(({ subject }) => subject));
      const usable = found
        .filter((finding) => inBatch.has(finding.subject) &&
          (finding.other === null || inBatch.has(finding.other) || referenced.has(finding.other)) &&
          acceptableFinding(finding))
        .slice(0, most);
      if (usable.length > 0) {
        await this.findings.insertMany(usable.map(({ kind, subject, other, value, reason }, index) => ({
          run, order: kept + index, kind, subject, other, value, reason,
        })));
      }
      kept += usable.length;
      reviewed += batch.length;
      through = batch.at(-1)!.key;
    }

    await this.runs.updateOne({ _id: run }, {
      $set: {
        status: problem === undefined ? "FINISHED" : "FAILED",
        finishedAt: this.clock(),
        reviewed,
        ...(through === undefined ? {} : { through }),
        ...(problem === undefined ? {} : { problem }),
      },
      $unset: { running: "" },
    });
    return { run };
  }

  async _resume(_: Record<string, never>): Promise<{ after: string | null }> {
    const latest = await this.runs.findOne({ through: { $exists: true } }, { sort: { startedAt: -1, _id: -1 } });
    return { after: latest?.through ?? null };
  }

  /** The run that is running and has not stalled. A query, so it can be read while a long review holds the actions. */
  async _running(_: Record<string, never>): Promise<Array<{ run: Run }>> {
    const since = new Date(this.clock().getTime() - this.stalledAfterMs);
    const running = await this.runs.findOne({ running: true, startedAt: { $gt: since } }, { projection: { _id: 1 } });
    return running === null ? [] : [{ run: running._id }];
  }

  /**
   * The most recent run. One still marked running past the stall time (the server stopped during it) reads as
   * failed, as `start` would record it, so a page does not wait for it forever.
   */
  async _latest(_: Record<string, never>) {
    const latest = await this.runs.findOne({}, { sort: { startedAt: -1, _id: -1 } });
    if (latest === null) return [];
    const stalled = latest.running === true && latest.startedAt.getTime() <= this.clock().getTime() - this.stalledAfterMs;
    return [{
      run: latest._id,
      status: stalled ? "FAILED" as const : latest.status,
      startedAt: latest.startedAt,
      finishedAt: latest.finishedAt ?? null,
      problem: stalled ? STOPPED : latest.problem ?? null,
      reviewed: latest.reviewed,
      found: await this.findings.countDocuments({ run: latest._id }),
    }];
  }

  async _findings({ run }: { run: Run }) {
    const rows = await this.findings.find({ run }).sort({ order: 1 }).toArray();
    return rows.map(({ kind, subject, other, value, reason }) => ({ kind, subject, other, value, reason }));
  }
}
