import { MongoServerError, type Collection, type Db, type Document } from "mongodb";

type User = string;

interface Pair {
  _id: string;
  first: User;
  second: User;
  firstInterested?: boolean;
  secondInterested?: boolean;
  firstSeen?: boolean;
  secondSeen?: boolean;
  firstChoice?: string;
  secondChoice?: string;
  notice?: string;
  request?: { id: string; from: User; to: User; state: "pending" | "declined" | "accepted" };
}

function pairFor(user: User, other: User) {
  const [first, second] = user < other ? [user, other] : [other, user];
  return { _id: JSON.stringify([first, second]), first, second };
}

export class SelfMatch extends Error {}
export class NoPass extends Error {}
export class NoMatch extends Error {}
export class NoChoice extends Error {}
export class NoConnectionRequest extends Error {}

function relationship(pair: Pair | null, user: User) {
  if (pair?.firstInterested && pair.secondInterested) return { status: "connected", request: null };
  if (pair?.request?.from === user) return { status: "sent", request: null };
  if (pair?.request?.state === "pending" && pair.request.to === user) return { status: "incoming", request: pair.request.id };
  return { status: "available", request: null };
}

const mutual = { $and: [{ $eq: ["$firstInterested", true] }, { $eq: ["$secondInterested", true] }] };

/** Each unordered pair has one document. Receipts identify the exact choice being undone. */
export class Matching {
  private readonly pairs: Collection<Pair>;

  constructor(database: Db) {
    this.pairs = database.collection("matching.pairs");
  }

  /** Both swipes and requests may be the first concurrent write to the same unordered pair. */
  async #updatePair(id: string, update: Document[]) {
    const filter = { _id: id };
    try {
      return (await this.pairs.findOneAndUpdate(filter, update, { upsert: true, returnDocument: "after" }))!;
    } catch (error) {
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
      return (await this.pairs.findOneAndUpdate(filter, update, { returnDocument: "after" }))!;
    }
  }

  async requestConnection({ user, other }: { user: User; other: User }) {
    if (user === other) throw new SelfMatch("You cannot choose your own card.");
    const pair = pairFor(user, other);
    const request = { id: crypto.randomUUID(), from: user, to: other, state: "pending" };
    const saved = await this.#updatePair(pair._id, [{ $set: {
      first: { $literal: pair.first }, second: { $literal: pair.second },
      request: { $cond: [
        { $or: [mutual, { $eq: ["$request.state", "pending"] }, { $eq: ["$request.from", { $literal: user }] }] },
        "$request", { $literal: request },
      ] },
    } }]);
    return { status: relationship(saved, user).status };
  }

  async respondToRequest({ user, request, accept }: { user: User; request: string; accept: boolean }) {
    const receipt = { "request.id": request, "request.to": user };
    const state = accept ? "accepted" : "declined";
    const update = accept
      ? { $set: { "request.state": state, firstInterested: true, secondInterested: true, notice: crypto.randomUUID() },
          $unset: { firstChoice: "", secondChoice: "", firstSeen: "", secondSeen: "" } } as const
      : { $set: { "request.state": state } } as const;
    const saved = await this.pairs.updateOne({ ...receipt, "request.state": "pending" }, update);
    if (!saved.matchedCount && !await this.pairs.findOne({ ...receipt, "request.state": state })) {
      throw new NoConnectionRequest("This connection request is no longer available.");
    }
    return { request };
  }

  async _connection({ user, other }: { user: User; other: User }) {
    const pair = await this.pairs.findOne({ _id: pairFor(user, other)._id });
    return relationship(pair, user);
  }

  async _incoming({ user }: { user: User }) {
    const pairs = await this.pairs.find({ "request.to": user, "request.state": "pending" }).sort({ _id: 1 }).toArray();
    return pairs.map(({ request }) => ({ request: request!.id, other: request!.from }));
  }

  async choose({ user, other, interested }: { user: User; other: User; interested: boolean }) {
    if (user === other) throw new SelfMatch("You cannot choose your own card.");

    const pair = pairFor(user, other);
    const choice = user === pair.first ? "firstInterested" : "secondInterested";
    const receipt = user === pair.first ? "firstChoice" : "secondChoice";
    // Preserve false (Pass) as well as true. Both choices live in the same atomic write boundary.
    const update = [{ $set: {
      first: { $literal: pair.first },
      second: { $literal: pair.second },
      [choice]: { $ifNull: ["$" + choice, interested] },
      [receipt]: { $ifNull: ["$" + receipt, crypto.randomUUID()] },
    } }, { $set: {
      notice: { $cond: [mutual, { $ifNull: ["$notice", crypto.randomUUID()] }, "$$REMOVE"] },
      request: { $cond: [{ $and: [mutual, { $ne: ["$request.state", "accepted"] }] }, "$$REMOVE", "$request"] },
    } }];
    const saved = await this.#updatePair(pair._id, update);
    return { other, choice: saved[receipt]! };
  }

  async undoChoice({ user, choice }: { user: User; choice: string }) {
    const pair = await this.pairs.findOne({ $or: [{ first: user, firstChoice: choice }, { second: user, secondChoice: choice }] });
    if (!pair) throw new NoChoice("That choice is no longer available to undo.");
    const side = pair.first === user ? "first" : "second";
    const result = await this.pairs.updateOne({ _id: pair._id, [side + "Choice"]: choice }, [
      { $unset: [side + "Interested", side + "Choice", "firstSeen", "secondSeen", "notice"] },
      { $set: { request: { $cond: [{ $eq: ["$request.state", "accepted"] }, "$$REMOVE", "$request"] } } },
    ]);
    if (!result.modifiedCount) throw new NoChoice("That choice is no longer available to undo.");
    return { other: pair.first === user ? pair.second : pair.first };
  }

  async undoPass({ user, other }: { user: User; other: User }) {
    const { _id, first } = pairFor(user, other);
    const choice = user === first ? "firstInterested" : "secondInterested";
    const result = await this.pairs.updateOne({ _id, [choice]: false }, { $unset: { [choice]: "", [user === first ? "firstChoice" : "secondChoice"]: "" } });
    if (result.modifiedCount === 0) throw new NoPass("There is no Pass to undo for this person.");
    return { other };
  }

  async _reviewed({ user, other }: { user: User; other: User }): Promise<Array<{ other: User }>> {
    const { _id, first } = pairFor(user, other);
    const choice = user === first ? "firstInterested" : "secondInterested";
    const found = await this.pairs.findOne({ _id, [choice]: { $exists: true } });
    return found === null ? [] : [{ other }];
  }

  async markSeen({ user, other, notice }: { user: User; other: User; notice: string }) {
    const { _id, first } = pairFor(user, other);
    const seen = user === first ? "firstSeen" : "secondSeen";
    const result = await this.pairs.updateOne(
      { _id, firstInterested: true, secondInterested: true, notice: notice === `legacy:${_id}` ? { $exists: false } : notice }, { $set: { [seen]: true } },
    );
    if (result.matchedCount === 0) throw new NoMatch("There is no mutual match to mark as seen.");
    return { other };
  }

  async forget({ user }: { user: User }) {
    await this.pairs.deleteMany({ $or: [{ first: user }, { second: user }] });
    return { user };
  }

  async _matches({ user }: { user: User }): Promise<Array<{ other: User; seen: boolean; notice: string }>> {
    const pairs = await this.pairs.find({
      $or: [{ first: user }, { second: user }],
      firstInterested: true,
      secondInterested: true,
    }).sort({ _id: 1 }).toArray();
    return pairs.map(({ _id, first, second, firstSeen, secondSeen, notice }) => ({
      other: user === first ? second : first,
      seen: (user === first ? firstSeen : secondSeen) === true,
      notice: notice ?? `legacy:${_id}`,
    }));
  }
}
