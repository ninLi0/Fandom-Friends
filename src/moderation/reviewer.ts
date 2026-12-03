/**
 * What the Reviewing concept asks of an outside reviewer, and what it gets back.
 *
 * The server uses the Claude reviewer in ./claude.ts. Tests pass their own, so no test calls a real service.
 */

/** One entry under review. `key` orders the entries; a later review starts after the last key it reached. */
export interface ReviewEntry<Subject extends string = string> {
  subject: Subject;
  key: string;
  name: string;
  kind: string;
  otherNames: string[];
  parents: Subject[];
  source: string | null;
  qualifier: string | null;
}

/** Another entry a finding may point to, such as the fandom a character belongs under. */
export interface ReviewReference<Subject extends string = string> {
  subject: Subject;
  name: string;
  kind: string;
}

/** One proposed change, about one entry of the batch, with a one-sentence reason. */
export interface ReviewFinding<Subject extends string = string> {
  kind: string;
  subject: Subject;
  other: Subject | null;
  value: string | null;
  reason: string;
}

export interface ReviewBatch<Subject extends string = string> {
  entries: ReviewEntry<Subject>[];
  references: ReviewReference<Subject>[];
  /** The most findings this batch may return. */
  most: number;
}

export interface Reviewer {
  review<Subject extends string>(batch: ReviewBatch<Subject>): Promise<ReviewFinding<Subject>[]>;
}

/** A reviewer failure described in a sentence that is safe to show a moderator. It never contains a key. */
export class ReviewProblem extends Error {}
