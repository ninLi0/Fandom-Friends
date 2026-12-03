# Reviewing

## Purpose

Have an outside reviewer read a list of entries and point out what may need
fixing, without changing anything itself.

## Principle

A review is started and is running, so starting another is refused. It
begins, and the entries are handed to it with the entries a finding may point
to. The reviewer
reads them in batches and returns findings, each about one entry, with the
kind of change and a one-sentence reason. A finding about an entry the review
was not given is dropped. The review finishes, records the last entry it
reviewed, and its findings can be read. With no reviewer set up, starting a
review is refused.

## Types

```types
external Subject
  What an entry stands for, and what a finding is about.
opaque Entries
  The entries to review, in order: each with its subject, an ordering key, its names, kind, parents, and source.
opaque References
  Other entries a finding may point to, each with its subject, name, and kind.
RunStatus is RUNNING or FINISHED or FAILED
  Where a review stands.
```

## State

```state
a set of Runs with
  a startedAt DateTime
  a status RunStatus
  an optional finishedAt DateTime
  an optional problem String
  a reviewed Number
  an optional through String
  a begun Flag

a set of Findings with
  a run Run
  a kind String
  a subject Subject
  an optional other Subject
  an optional value String
  a reason String

Rule: at most one run is running.
Rule: a run's findings are kept to a fixed largest number.
```

## Actions

```actions
start () : returns (run: Run)
  where no reviewer is set up
  then
    refuses REVIEWER_NOT_CONFIGURED "No reviewer is set up."
  where a run started less than 15 minutes ago is still running
  then
    refuses REVIEW_RUNNING "A review is already running."
  where no run is running, or the running one started 15 minutes ago or more
  then
    mark a run that is still running as failed, because it stopped before finishing
    add a running run started now, not yet begun, with nothing reviewed
    returns run

begin (run: Run) : returns (run: Run)
  where run is not running or has already begun
  then
    refuses REVIEW_NOT_WAITING "This review is not waiting to begin."
  where run is running and has not begun
  then
    mark run begun
    returns run

review (run: Run, entries: Entries, references: References) : returns (run: Run)
  where run is not running
  then
    refuses RUN_NOT_RUNNING "This review is not running."
  where run is running
  then
    send the entries to the reviewer in batches, each with the references
    keep each finding whose subject is an entry of its batch and whose other is an entry or a reference, until the run has the largest number of findings
    record how many entries were reviewed and the ordering key of the last one
    mark run finished, or failed with a short description of the problem if the reviewer could not answer
    returns run
```

## Queries

```queries
_resume () : one (after: String | null)
  answers the ordering key of the last entry reviewed by the most recent run that reviewed any
  answers null when no run has reviewed anything
_running () : optional (run: Run)
  answers the run that is running, unless it started 15 minutes ago or more
  answers no row when no run is running
_latest () : optional (run: Run, status: RunStatus, startedAt: DateTime, finishedAt: DateTime | null, problem: String | null, reviewed: Number, found: Number)
  answers the most recently started run, with how many findings it kept
  answers a run still marked running that started longer ago than the stall time as FAILED, with the problem "The review stopped before it finished."
  answers no row before the first run
_findings (run: Run) : many (kind: String, subject: Subject, other: Subject | null, value: String | null, reason: String)
  answers the run's findings
  answers no rows for an unknown run or a run that found nothing
  orders rows in the order they were found
```
