/**
 * Helpers for the moderation tests: a reviewer that answers what a test tells it to, and an app with a moderator.
 * No test calls a real service, so no test needs an API key.
 */
import type { Db } from "mongodb";
import type { FandomCatalog } from "../../src/catalog/wikidata.ts";
import type { ReviewBatch, Reviewer, ReviewFinding } from "../../src/moderation/reviewer.ts";
import { startApp } from "./app.ts";

/** What a fake reviewer is asked: the batch it receives. */
export type Answer = (batch: ReviewBatch<string>) => ReviewFinding<string>[] | Promise<ReviewFinding<string>[]>;

/** A reviewer that records every batch it receives and answers with `answer`. */
export function fakeReviewer(answer: Answer = () => []): Reviewer & { batches: ReviewBatch<string>[] } {
  const batches: ReviewBatch<string>[] = [];
  return {
    batches,
    async review<Subject extends string>(batch: ReviewBatch<Subject>) {
      batches.push(batch);
      return (await answer(batch)) as ReviewFinding<Subject>[];
    },
  };
}

/** The subject of the entry or reference with this name in a batch. */
export function subjectCalled(batch: ReviewBatch<string>, name: string): string {
  const found = [...batch.entries, ...batch.references].find((entry) => entry.name === name);
  if (found === undefined) throw new Error(`The batch has no tag called ${name}.`);
  return found.subject;
}

/** The test app, with `mod-mika` holding the moderator role and `olive` an ordinary person. */
export async function startModeratedApp(database: Db, options: { tagReviewer?: Reviewer | null; fandomCatalog?: FandomCatalog } = {}) {
  const app = await startApp(database, options);
  await app.runtime.instances.Granting.grant({ user: "mod-mika", role: "moderator" });
  const mika = await app.person("mod-mika");
  const olive = await app.person("olive");
  return { ...app, mika, olive };
}
