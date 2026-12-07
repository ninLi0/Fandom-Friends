import { createWikidataCatalog } from "../src/catalog/wikidata.ts";
import { backfillChineseLabels, backfillPairingLabels } from "../src/seed/chinese-labels.ts";
import { connectMongo } from "../src/storage/mongo.ts";

if (import.meta.main) {
  const { db, client } = await connectMongo();
  try {
    const { checked, updated } = await backfillChineseLabels(db, createWikidataCatalog().chineseLabels);
    const pairings = await backfillPairingLabels(db);
    console.log(`Checked ${checked} Wikidata tags and added ${updated} Chinese labels. Updated ${pairings} pairing labels from their saved characters.`);
  } finally {
    await client.close();
  }
}
