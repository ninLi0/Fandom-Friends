import type { Db } from "mongodb";
import { wikidataLabelBatchSize } from "../catalog/wikidata.ts";
import { normalizeCharacterName } from "../pairings.ts";
import { characters } from "./vocabulary.ts";

/** Fill missing labels on old Wikidata imports, including entries outside the bundled catalog. */
export async function backfillChineseLabels(
  db: Db, lookup: (ids: string[]) => Promise<Map<string, string>>, bundledIds?: ReadonlySet<string>,
) {
  const tags = db.collection<{ _id: string; zhName?: string; zhNameKey?: string }>("tagging.tags");
  const filter = { _id: /^source:wikidata(?:-character)?:Q[1-9]\d{0,14}$/u, zhName: { $exists: false } };
  const cursor = tags.find(filter, { projection: { _id: 1 } }).sort({ _id: 1 });
  const batch: string[] = [];
  let checked = 0;
  let updated = 0;

  async function saveBatch() {
    const ids = batch.map((tag) => tag.slice(tag.lastIndexOf(":") + 1));
    const names = await lookup([...new Set(ids)]);
    const updates = batch.flatMap((_id, index) => {
      const zhName = names.get(ids[index]!);
      if (!zhName) return [];
      return [{ updateOne: {
        filter: { _id, zhName: { $exists: false } },
        update: { $set: { zhName, zhNameKey: normalizeCharacterName(zhName) } },
      } }];
    });
    if (updates.length) updated += (await tags.bulkWrite(updates)).modifiedCount;
    checked += batch.length;
    batch.length = 0;
  }

  try {
    for await (const { _id } of cursor) {
      if (bundledIds?.has(_id.slice(_id.lastIndexOf(":") + 1))) continue;
      batch.push(_id);
      if (batch.length === wikidataLabelBatchSize) {
        await saveBatch();
        await Bun.sleep(250);
      }
    }
    if (batch.length) await saveBatch();
    return { checked, updated };
  } finally {
    await cursor.close();
  }
}

interface PairingMember { _id: string; name: string; zhName?: string; pending?: true }
const starterCharacters = new Map(characters.map((character) => [character.name, character]));

function pairingMember(member: PairingMember) {
  if (member.pending) return;
  if (member._id.startsWith("source:wikidata-character:")) return { name: member.name, zhName: member.zhName };
  const starter = !member._id.startsWith("source:") && starterCharacters.get(member.name);
  if (starter) return { name: starter.pairingName ?? member.name, zhName: member.zhName };
}

/** Older generated pairings can have ordinary UUIDs. Identify their two characters through their saved placements. */
export async function backfillPairingLabels(db: Db) {
  const tags = db.collection<PairingMember & { zhNameKey?: string }>("tagging.tags");
  const pairings = tags.aggregate<{ _id: string; name: string; zhName?: string; parents: PairingMember[] }>([
    { $match: { pending: { $ne: true }, name: /\//u,
      $or: [{ _id: /^source:pairing:/u }, { _id: { $not: /^source:/u } }] } },
    { $lookup: { from: "grouping.placed", localField: "_id", foreignField: "item", as: "direct" } },
    { $match: { direct: { $size: 2 } } },
    { $lookup: { from: "tagging.tags", localField: "direct.parent", foreignField: "_id", as: "parents" } },
    { $project: { name: 1, zhName: 1, "parents._id": 1, "parents.name": 1, "parents.zhName": 1, "parents.pending": 1 } },
  ]);
  let updated = 0;
  try {
    for await (const { _id, name, zhName: previous, parents } of pairings) {
      if (parents.length !== 2) continue;
      const [a, b] = parents.map(pairingMember);
      if (!a || !b || a.name === b.name || (!a.zhName && !b.zhName)) continue;
      for (const [first, second] of [[a, b], [b, a]] as const) {
        const english = `${first.name}/${second.name}`;
        if (name !== english && !(_id.startsWith("source:pairing:") && name === `${english} (Pairing)`)) continue;
        const zhName = `${first.zhName ?? first.name}/${second.zhName ?? second.name}`;
        if (previous === zhName) break;
        // A repeat run can now translate the second half of an earlier, partially translated label.
        const wasPartial = first.zhName && second.zhName &&
          (previous === `${first.zhName}/${second.name}` || previous === `${first.name}/${second.zhName}`);
        if (previous && !wasPartial) break;
        const result = await tags.updateOne(
          { _id, name, zhName: previous ?? { $exists: false } },
          { $set: { zhName, zhNameKey: normalizeCharacterName(zhName) } },
        );
        updated += result.modifiedCount;
        break;
      }
    }
    return updated;
  } finally {
    await pairings.close();
  }
}
