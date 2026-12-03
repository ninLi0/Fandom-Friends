/**
 * Development only: runs one tag review with a scripted stand-in for Claude, so the moderators' page has
 * suggestions to accept and dismiss without an API key.
 *
 *   MONGODB_URI='mongodb://127.0.0.1:27017/fandomfriends_moderation?directConnection=true' bun scripts/fake-tag-review.ts
 *
 * The server never imports this file, and no request can reach it. It also refuses to run with NODE_ENV=production
 * or against a database that is not on this computer.
 *
 * It first adds four tags with mistakes in them, as people adding tags quickly might, unless they exist already:
 * "Frieren anime", "Dungeon Mesh", "Laios", and "asdf test". It also adds "Jinx" under "League of Legends" only,
 * although she is in "Arcane" too. Then the stand-in proposes one fix of each kind about them. Each proposal goes
 * through the same checks as Claude's, so one about a tag that is gone, or a change already suggested, accepted,
 * or dismissed, does not come back.
 */
import type { ConceptImplementation } from "@mit-sdg/sync-engine/assembly";
import type { Reviewing } from "../src/concepts/Reviewing/registry.ts";
import type { Tag } from "../src/concepts/Tagging/Tagging.ts";
import { createRuntime } from "../src/host/runtime.ts";
import type { ReviewBatch, Reviewer, ReviewFinding } from "../src/moderation/reviewer.ts";
import { connectMongo, localMongoUri } from "../src/storage/mongo.ts";

const uri = process.env.MONGODB_URI ?? localMongoUri;
const host = new URL(uri.replace(/^mongodb(\+srv)?:/, "http:")).hostname;
if (process.env.NODE_ENV === "production" || !["127.0.0.1", "localhost", "[::1]"].includes(host)) {
  console.error("This script is for a database on this computer only. It changes nothing elsewhere.");
  process.exit(1);
}

const flawed = ["Frieren anime", "Dungeon Mesh", "Laios", "asdf test"];

/** The scripted proposals, by tag name. A proposal whose tags are not in the batch is left out. */
const scripted: Array<{ kind: string; subject: string; other?: string; value?: string; reason: string }> = [
  { kind: "merge", subject: "Frieren anime", other: "Frieren", reason: "Frieren anime is the same series as Frieren." },
  { kind: "rename", subject: "Dungeon Mesh", value: "Dungeon Meshi", reason: "The title is missing its last letter." },
  { kind: "name", subject: "Dungeon Mesh", value: "Delicious in Dungeon", reason: "Delicious in Dungeon is the official English title." },
  { kind: "move", subject: "Laios", other: "Dungeon Mesh", reason: "Laios is a character from Dungeon Meshi and belongs under it." },
  { kind: "place", subject: "Jinx", other: "Arcane", reason: "Jinx is a main character of Arcane as well as League of Legends." },
  { kind: "retire", subject: "asdf test", reason: "This looks like a test entry, not a fandom or interest." },
];

const scriptedReviewer: Reviewer = {
  async review<Subject extends string>({ entries, references }: ReviewBatch<Subject>) {
    const named = new Map<string, Subject>([...references, ...entries].map(({ name, subject }) => [name, subject]));
    const reviewed = new Set<string>(entries.map(({ subject }) => subject));
    const findings: ReviewFinding<Subject>[] = [];
    for (const { kind, subject, other, value, reason } of scripted) {
      const about = named.get(subject);
      const target = other === undefined ? null : named.get(other);
      if (about === undefined || !reviewed.has(about) || target === undefined) continue;
      findings.push({ kind, subject: about, other: target, value: value ?? null, reason });
    }
    return findings;
  },
};

const { client, db } = await connectMongo({ uri });
try {
  const runtime = createRuntime({ database: db, publicOrigin: "http://localhost", tagReviewer: scriptedReviewer });
  const { Tagging, Grouping, Approving } = runtime.instances;
  const added = new Map<string, Tag>();
  for (const name of [...flawed, "League of Legends", "Arcane", "Jinx"]) {
    if ((await Tagging._taken({ name })).length === 0) {
      added.set(name, (await Tagging.define({ name })).tag);
      console.log(`Added the tag ${name}.`);
    }
  }
  // A Jinx made here lies under League of Legends only.
  const jinx = added.get("Jinx");
  const [league] = await Tagging._taken({ name: "League of Legends" });
  if (jinx !== undefined && league !== undefined) await Grouping.place({ item: jinx, parent: league.tag });

  // Through the application, as the server does it, so the review's reactions run.
  const reviewing = (runtime.application.concepts as unknown as { Reviewing: ConceptImplementation<typeof Reviewing> }).Reviewing;
  const { run } = await reviewing.start({});
  await reviewing.begin({ run });
  await runtime.application.whenIdle();

  const [latest] = await runtime.instances.Reviewing._latest({});
  const pending = await Approving._pending({});
  console.log(`Review ${latest?.status.toLowerCase() ?? "missing"}: read ${latest?.reviewed ?? 0} tags, found ${latest?.found ?? 0}.`);
  console.log(`${pending.length} suggestion(s) are pending. Open /moderate to see them.`);
  const names = new Map((await Tagging._catalog({})).tags.map(({ tag, name }) => [tag, name]));
  for (const { kind, subject, other, value } of pending) {
    const about = (tag: Tag | null) => (tag === null ? "" : names.get(tag) ?? "(gone)");
    console.log(`- ${kind}: ${about(subject)}${other ? ` -> ${about(other)}` : ""}${value ? ` -> ${value}` : ""}`);
  }
  await runtime.gateway.beginDrain();
} finally {
  await client.close();
}
