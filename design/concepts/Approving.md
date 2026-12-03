# Approving

## Purpose

Let proposed changes wait for a person's decision, so that nothing proposed
takes effect until someone accepts it.

## Principle

A reviewer proposes merging "Frieren (anime)" into "Frieren", because both name
the same series. The proposal is pending. Proposing the same change again
returns the same pending proposal instead of storing a second one. A moderator
accepts it: it is no longer pending, and it records who accepted it and when.
Accepting or dismissing it again is refused, because it has been decided.
Another proposal is dismissed, and it also leaves the pending list.

## Types

```types
external User
  The person who decides on a proposal.
external Subject
  What a proposal is about.
Status is PENDING or ACCEPTED or DISMISSED
  Where a proposal stands.
```

## State

```state
a set of Proposals with
  a kind String
  a subject Subject
  an optional other Subject
  an optional value String
  a reason String
  a proposedAt DateTime
  a status Status
  an optional decidedBy User
  an optional decidedAt DateTime

Rule: no two pending proposals have the same kind, subject, other, and value.
Rule: a proposal has a decidedBy and a decidedAt exactly when it is not pending.
```

## Actions

```actions
propose (kind: String, subject: Subject, other?: Subject | null, value?: String | null, reason: String) : returns (proposal: Proposal)
  where kind is blank or longer than 40 characters, value is longer than 200 characters, or reason is blank or longer than 300 characters
  then
    refuses INVALID_PROPOSAL "A proposal needs a kind and a reason, each of a reasonable length."
  where a pending proposal has the same kind, subject, other, and value
  then
    change nothing
    returns proposal
  where no pending proposal is the same
  then
    add a pending proposal with kind, subject, other, value, and reason, proposed now
    returns proposal

accept (proposal: Proposal, by: User) : returns (proposal: Proposal)
  where proposal is unknown
  then
    refuses PROPOSAL_NOT_FOUND "There is no such proposal."
  where proposal is not pending
  then
    refuses PROPOSAL_DECIDED "This proposal has already been decided."
  where proposal is pending
  then
    mark proposal accepted by by, now
    returns proposal

dismiss (proposal: Proposal, by: User) : returns (proposal: Proposal)
  where proposal is unknown
  then
    refuses PROPOSAL_NOT_FOUND "There is no such proposal."
  where proposal is not pending
  then
    refuses PROPOSAL_DECIDED "This proposal has already been decided."
  where proposal is pending
  then
    mark proposal dismissed by by, now
    returns proposal
```

## Queries

```queries
_pending () : many (proposal: Proposal, kind: String, subject: Subject, other: Subject | null, value: String | null, reason: String, proposedAt: DateTime)
  answers every pending proposal
  answers no rows when nothing is pending
  orders rows by proposedAt, then by proposal identity
_get (proposal: Proposal) : optional (kind: String, subject: Subject, other: Subject | null, value: String | null, reason: String, status: Status)
  answers the proposal's change, reason, and status
  answers no row for an unknown proposal
_alike (kind: String, subject: Subject, other: Subject | null, value: String | null) : many (proposal: Proposal, status: Status)
  answers every proposal with this kind, subject, other, and value, whatever its status
  answers no rows when there is none
  orders rows by proposedAt, then by proposal identity
```
