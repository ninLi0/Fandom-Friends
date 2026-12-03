import type { Collection, Db } from "mongodb";
import { isDuplicateKey } from "../../storage/mongo.ts";

export class GroupSameItem extends Error {}
export class GroupAlreadyPlaced extends Error {}
export class GroupCycle extends Error {}
export class GroupNotPlaced extends Error {}

/** One item placed directly under one parent. The pair is unique. */
interface PlacedDocument<Item> {
  item: Item;
  parent: Item;
}

const ALREADY_PLACED = "The item is already placed under this parent.";
const CYCLE = "The item cannot be placed under a parent that already lies under it.";

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** Every placement, readable in both directions. */
interface Placements<Item> {
  parentsOf: Map<Item, Item[]>;
  childrenOf: Map<Item, Item[]>;
}

/**
 * Every item reached from `start` by following `next` any number of steps, each once, with whether it is one
 * step away. `start` itself is never among them. Each item is visited once, so the walk ends even if the
 * stored placements hold a cycle.
 */
function reach<Item>(start: Item, next: Map<Item, Item[]>): Map<Item, boolean> {
  const direct = new Set(next.get(start) ?? []);
  const reached = new Map<Item, boolean>();
  const waiting = [...direct];
  for (let current = waiting.pop(); current !== undefined; current = waiting.pop()) {
    if (current === start || reached.has(current)) continue;
    reached.set(current, direct.has(current));
    waiting.push(...(next.get(current) ?? []));
  }
  return reached;
}

/** Lets a specific thing count as part of the broader things it belongs to. */
export class GroupingConcept<Item extends string = string> {
  private readonly placed: Collection<PlacedDocument<Item>>;
  private indexes: Promise<unknown> | undefined;

  constructor(database: Db, name = "Grouping") {
    this.placed = database.collection(`${name.toLowerCase()}.placed`);
  }

  /** Creates the index once. If creating it fails, the next action tries again. */
  #ready() {
    this.indexes ??= this.placed.createIndex({ item: 1, parent: 1 }, { unique: true }).catch((error: unknown) => {
      this.indexes = undefined;
      throw error;
    });
    return this.indexes;
  }

  /**
   * Reads every placement, for the writes and the queries that need the whole graph. With the prefilled characters
   * there are a couple of thousand, so `_above`, which runs for every tag on every card, walks upward instead.
   */
  async #placements(): Promise<Placements<Item>> {
    const parentsOf = new Map<Item, Item[]>();
    const childrenOf = new Map<Item, Item[]>();
    const add = (lists: Map<Item, Item[]>, from: Item, to: Item) => {
      const list = lists.get(from);
      if (list === undefined) lists.set(from, [to]);
      else list.push(to);
    };
    for (const { item, parent } of await this.placed.find().toArray()) {
      add(parentsOf, item, parent);
      add(childrenOf, parent, item);
    }
    return { parentsOf, childrenOf };
  }

  async place({ item, parent }: { item: Item; parent: Item }) {
    if (item === parent) throw new GroupSameItem("An item cannot be placed under itself.");
    await this.#ready();
    const before = await this.#placements();
    if (before.parentsOf.get(item)?.includes(parent)) throw new GroupAlreadyPlaced(ALREADY_PLACED);
    if (reach(parent, before.parentsOf).has(item)) throw new GroupCycle(CYCLE);

    let saved;
    try {
      saved = await this.placed.insertOne({ item, parent } as PlacedDocument<Item>);
    } catch (error) {
      if (isDuplicateKey(error)) throw new GroupAlreadyPlaced(ALREADY_PLACED);
      throw error;
    }

    // There are no transactions, so another placement may have been saved since the first read. Reading again
    // after saving means that of several placements that would close a cycle together, the last to look sees
    // all of them and takes its own back. If the server stops between the two writes, the cycle stays, and
    // every walk still ends.
    const after = await this.#placements();
    if (reach(parent, after.parentsOf).has(item)) {
      await this.placed.deleteOne({ _id: saved.insertedId });
      throw new GroupCycle(CYCLE);
    }
    return { item, parent };
  }

  async ensureParents({ item, parents }: { item: Item; parents: Item[] }) {
    for (const parent of parents) {
      try {
        await this.place({ item, parent });
      } catch (error) {
        if (!(error instanceof GroupAlreadyPlaced)) throw error;
      }
    }
    return { item };
  }

  async remove({ item, parent }: { item: Item; parent: Item }) {
    const removed = await this.placed.deleteOne({ item, parent } as PlacedDocument<Item>);
    if (removed.deletedCount === 0) throw new GroupNotPlaced("The item is not placed under this parent.");
    return { item, parent };
  }

  /** Makes parent the item's only parent. The new placement is saved before the old ones go. */
  async move({ item, parent }: { item: Item; parent: Item }) {
    if (item === parent) throw new GroupSameItem("An item cannot be placed under itself.");
    await this.#ready();
    const before = await this.#placements();
    const parents = before.parentsOf.get(item) ?? [];
    if (parents.length === 1 && parents[0] === parent) throw new GroupAlreadyPlaced(ALREADY_PLACED);
    if (reach(parent, before.parentsOf).has(item)) throw new GroupCycle(CYCLE);
    if (!parents.includes(parent)) {
      let savedId;
      try {
        savedId = (await this.placed.insertOne({ item, parent } as PlacedDocument<Item>)).insertedId;
      } catch (error) {
        if (!isDuplicateKey(error)) throw error;
      }
      // As in `place`: a placement saved meanwhile may close a cycle with this one.
      const after = await this.#placements();
      if (reach(parent, after.parentsOf).has(item)) {
        if (savedId !== undefined) await this.placed.deleteOne({ _id: savedId });
        throw new GroupCycle(CYCLE);
      }
    }
    await this.placed.deleteMany({ item, parent: { $ne: parent } } as never);
    return { item, parent };
  }

  /**
   * Moves what lies directly under `from` to lie directly under `to`, as when two items become one. An item that
   * lies above `to`, and `to` itself, stay where they are, because moving them would close a cycle.
   */
  async transfer({ from, to }: { from: Item; to: Item }) {
    if (from === to) throw new GroupSameItem("An item cannot be placed under itself.");
    await this.#ready();
    const { parentsOf, childrenOf } = await this.#placements();
    const aboveTo = reach(to, parentsOf);
    for (const child of childrenOf.get(from) ?? []) {
      if (child === to || aboveTo.has(child)) continue;
      try {
        await this.placed.updateOne({ item: child, parent: from } as PlacedDocument<Item>, { $set: { parent: to } as never });
      } catch (error) {
        // The child already lies directly under `to`, so only its placement under `from` goes.
        if (!isDuplicateKey(error)) throw error;
        await this.placed.deleteOne({ item: child, parent: from } as PlacedDocument<Item>);
      }
    }
    return { from, to };
  }

  /** Removes every placement that names the item, above or below it. */
  async forget({ item }: { item: Item }) {
    await this.placed.deleteMany({ $or: [{ item }, { parent: item }] } as never);
    return { item };
  }

  async _placements(_: Record<string, never>): Promise<{ placements: Array<{ item: Item; parent: Item }> }> {
    const rows = await this.placed.find().sort({ item: 1, parent: 1 }).toArray();
    return { placements: rows.map(({ item, parent }) => ({ item, parent })) };
  }

  async _under({ item }: { item: Item }): Promise<Array<{ member: Item; direct: boolean }>> {
    const { childrenOf } = await this.#placements();
    return [...reach(item, childrenOf)]
      .map(([member, direct]) => ({ member, direct }))
      .sort((left, right) => compareText(left.member, right.member));
  }

  /**
   * The same answer as `reach` over every placement, read one level at a time with the `{ item, parent }` index.
   * Each item is visited once, so the walk ends even if the stored placements hold a cycle.
   */
  async _above({ item }: { item: Item }): Promise<Array<{ broader: Item; direct: boolean }>> {
    const reached = new Map<Item, boolean>();
    const seen = new Set<Item>([item]);
    let direct: Set<Item> | undefined;
    for (let frontier = [item]; frontier.length > 0;) {
      const rows = await this.placed.find({ item: { $in: frontier } } as never, { projection: { _id: 0, parent: 1 } }).toArray();
      const parents = rows.map(({ parent }) => parent);
      direct ??= new Set(parents);
      frontier = [];
      for (const parent of parents) {
        if (seen.has(parent)) continue;
        seen.add(parent);
        reached.set(parent, direct.has(parent));
        frontier.push(parent);
      }
    }
    return [...reached]
      .map(([broader, isDirect]) => ({ broader, direct: isDirect }))
      .sort((left, right) => compareText(left.broader, right.broader));
  }

  async _top(_: Record<string, never>): Promise<Array<{ item: Item }>> {
    const { parentsOf, childrenOf } = await this.#placements();
    return [...childrenOf.keys()]
      .filter((item) => !parentsOf.has(item))
      .map((item) => ({ item }))
      .sort((left, right) => compareText(left.item, right.item));
  }
}
