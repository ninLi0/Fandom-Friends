import { MongoServerError, type Collection, type Db } from "mongodb";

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
}

function pairFor(user: User, other: User) {
  const [first, second] = user < other ? [user, other] : [other, user];
  return { _id: JSON.stringify([first, second]), first, second };
}

export class SelfMatch extends Error {}
export class NoPass extends Error {}
export class NoMatch extends Error {}
export class NoChoice extends Error {}

/** Each unordered pair has one document. Receipts identify the exact choice being undone. */
export class Matching {
  private readonly pairs: Collection<Pair>;

  constructor(database: Db) {
    this.pairs = database.collection("matching.pairs");
  }

  async choose({ user, other, interested }: { user: User; other: User; interested: boolean }) {
    if (user === other) throw new SelfMatch("You cannot choose your own card.");

    const pair = pairFor(user, other);
    const choice = user === pair.first ? "firstInterested" : "secondInterested";
    const receipt = user === pair.first ? "firstChoice" : "secondChoice";
    const filter = { _id: pair._id };
    // Preserve false (Pass) as well as true. Both choices live in the same atomic write boundary.
    const update = [{ $set: {
      first: { $literal: pair.first },
      second: { $literal: pair.second },
      [choice]: { $ifNull: ["$" + choice, interested] },
      [receipt]: { $ifNull: ["$" + receipt, crypto.randomUUID()] },
    } }, { $set: {
      notice: { $cond: [
        { $and: [{ $eq: ["$firstInterested", true] }, { $eq: ["$secondInterested", true] }] },
        { $ifNull: ["$notice", crypto.randomUUID()] }, "$$REMOVE",
      ] },
    } }];
    let saved: Pair | null;
    try {
      saved = await this.pairs.findOneAndUpdate(filter, update, { upsert: true, returnDocument: "after" });
    } catch (error) {
      // A simultaneous first choice may have inserted the pair while this upsert was running.
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
      saved = await this.pairs.findOneAndUpdate(filter, update, { returnDocument: "after" });
    }
    return { other, choice: saved![receipt]! };
  }

  async undoChoice({ user, choice }: { user: User; choice: string }) {
    const pair = await this.pairs.findOne({ $or: [{ first: user, firstChoice: choice }, { second: user, secondChoice: choice }] });
    if (!pair) throw new NoChoice("That choice is no longer available to undo.");
    const side = pair.first === user ? "first" : "second";
    const result = await this.pairs.updateOne({ _id: pair._id, [side + "Choice"]: choice }, {
      $unset: { [side + "Interested"]: "", [side + "Choice"]: "", firstSeen: "", secondSeen: "", notice: "" },
    });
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
