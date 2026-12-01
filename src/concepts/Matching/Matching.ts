import { MongoServerError, type Collection, type Db } from "mongodb";
import type { Account } from "../Authenticating/Authenticating.ts";

interface Pair {
  _id: string;
  first: Account;
  second: Account;
  firstInterested?: boolean;
  secondInterested?: boolean;
}

function pairFor(user: Account, other: Account) {
  const [first, second] = user < other ? [user, other] : [other, user];
  return { _id: JSON.stringify([first, second]), first, second };
}

export class SelfMatch extends Error {}

/** Each unordered account pair has one document and each side's first choice is final. */
export class Matching {
  private readonly pairs: Collection<Pair>;

  constructor(database: Db) {
    this.pairs = database.collection("matching.pairs");
  }

  async choose({ user, other, interested }: { user: Account; other: Account; interested: boolean }) {
    if (user === other) throw new SelfMatch("You cannot choose your own card.");

    const pair = pairFor(user, other);
    const choice = user === pair.first ? "firstInterested" : "secondInterested";
    const filter = { _id: pair._id };
    // Preserve false (Pass) as well as true. Both choices live in the same atomic write boundary.
    const update = [{ $set: {
      first: { $literal: pair.first },
      second: { $literal: pair.second },
      [choice]: { $ifNull: ["$" + choice, interested] },
    } }];
    try {
      await this.pairs.updateOne(filter, update, { upsert: true });
    } catch (error) {
      // A simultaneous first choice may have inserted the pair while this upsert was running.
      if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
      await this.pairs.updateOne(filter, update);
    }
    return { other };
  }

  async _reviewed({ user, other }: { user: Account; other: Account }): Promise<Array<{ other: Account }>> {
    const { _id, first } = pairFor(user, other);
    const choice = user === first ? "firstInterested" : "secondInterested";
    const found = await this.pairs.findOne({ _id, [choice]: { $exists: true } });
    return found === null ? [] : [{ other }];
  }

  async _matches({ user }: { user: Account }): Promise<Array<{ other: Account }>> {
    const pairs = await this.pairs.find({
      $or: [{ first: user }, { second: user }],
      firstInterested: true,
      secondInterested: true,
    }).sort({ _id: 1 }).toArray();
    return pairs.map(({ first, second }) => ({ other: user === first ? second : first }));
  }
}
