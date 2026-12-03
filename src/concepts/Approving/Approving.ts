import type { Collection, Db } from "mongodb";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class InvalidProposal extends Error {}
export class ProposalNotFound extends Error {}
export class ProposalDecided extends Error {}

export type Proposal = string & { readonly __brand: "Proposal" };
export type ProposalStatus = "PENDING" | "ACCEPTED" | "DISMISSED";

interface ProposalDocument<User, Subject> {
  _id: Proposal;
  kind: string;
  subject: Subject;
  other: Subject | null;
  value: string | null;
  reason: string;
  proposedAt: Date;
  status: ProposalStatus;
  decidedBy?: User;
  decidedAt?: Date;
  /** Present only while the proposal is pending. Its unique index keeps one pending copy of each change. */
  pendingKey?: string;
}

const INVALID = "A proposal needs a kind and a reason, each of a reasonable length.";
const NOT_FOUND = "There is no such proposal.";
const DECIDED = "This proposal has already been decided.";

function changeKey(kind: string, subject: string, other: string | null, value: string | null): string {
  return JSON.stringify([kind, subject, other, value]);
}

/** Lets proposed changes wait for a person's decision, so nothing proposed takes effect until someone accepts it. */
export class ApprovingConcept<User extends string = string, Subject extends string = string> {
  private readonly proposals: Collection<ProposalDocument<User, Subject>>;
  private indexes: Promise<unknown> | undefined;

  constructor(
    database: Db,
    name = "Approving",
    private readonly clock: () => Date = () => new Date(),
    private readonly freshID: () => string = () => crypto.randomUUID(),
  ) {
    this.proposals = database.collection(`${name.toLowerCase()}.proposals`);
  }

  /** Creates the indexes once. If creating them fails, the next action tries again. */
  #ready() {
    this.indexes ??= Promise.all([
      this.proposals.createIndex({ pendingKey: 1 }, { unique: true, partialFilterExpression: { pendingKey: { $exists: true } } }),
      this.proposals.createIndex({ status: 1, proposedAt: 1 }),
      this.proposals.createIndex({ kind: 1, subject: 1 }),
    ]).catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    return this.indexes;
  }

  async propose({ kind, subject, other = null, value = null, reason }: {
    kind: string;
    subject: Subject;
    other?: Subject | null;
    value?: string | null;
    reason: string;
  }) {
    if (kind.trim() === "" || kind.length > 40 || reason.trim() === "" || reason.length > 300 || (value !== null && value.length > 200)) {
      throw new InvalidProposal(INVALID);
    }
    await this.#ready();
    const pendingKey = changeKey(kind, subject, other, value);
    const existing = await this.proposals.findOne({ pendingKey }, { projection: { _id: 1 } });
    if (existing) return { proposal: existing._id };

    const proposal = this.freshID() as Proposal;
    try {
      await this.proposals.insertOne({
        _id: proposal, kind, subject, other, value, reason, proposedAt: this.clock(), status: "PENDING", pendingKey,
      });
      return { proposal };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      // The same change was proposed at the same moment. That pending copy is the one.
      const saved = await this.proposals.findOne({ pendingKey }, { projection: { _id: 1 } });
      if (!saved) throw error;
      return { proposal: saved._id };
    }
  }

  async #decide(proposal: Proposal, by: User, status: "ACCEPTED" | "DISMISSED") {
    const decided = await this.proposals.findOneAndUpdate(
      { _id: proposal, status: "PENDING" },
      { $set: { status, decidedBy: by, decidedAt: this.clock() } as Partial<ProposalDocument<User, Subject>>, $unset: { pendingKey: "" } },
    );
    if (decided) return { proposal };
    if ((await this.proposals.countDocuments({ _id: proposal }, { limit: 1 })) === 0) throw new ProposalNotFound(NOT_FOUND);
    throw new ProposalDecided(DECIDED);
  }

  async accept({ proposal, by }: { proposal: Proposal; by: User }) {
    return this.#decide(proposal, by, "ACCEPTED");
  }

  async dismiss({ proposal, by }: { proposal: Proposal; by: User }) {
    return this.#decide(proposal, by, "DISMISSED");
  }

  async _pending(_: Record<string, never>) {
    const rows = await this.proposals.find({ status: "PENDING" }).sort({ proposedAt: 1, _id: 1 }).toArray();
    return rows.map(({ _id, kind, subject, other, value, reason, proposedAt }) => ({
      proposal: _id, kind, subject, other: other ?? null, value: value ?? null, reason, proposedAt,
    }));
  }

  async _get({ proposal }: { proposal: Proposal }) {
    const found = await this.proposals.findOne({ _id: proposal });
    return found === null
      ? []
      : [{ kind: found.kind, subject: found.subject, other: found.other ?? null, value: found.value ?? null, reason: found.reason, status: found.status }];
  }

  async _alike({ kind, subject, other, value }: { kind: string; subject: Subject; other: Subject | null; value: string | null }) {
    const rows = await this.proposals
      .find({ kind, subject, other: other ?? null, value: value ?? null } as Partial<ProposalDocument<User, Subject>>)
      .sort({ proposedAt: 1, _id: 1 })
      .toArray();
    return rows.map(({ _id, status }) => ({ proposal: _id, status }));
  }
}
