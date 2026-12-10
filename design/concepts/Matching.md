# Matching

## Purpose

Let two people discover that they are interested in getting to know each other
through private choices or an explicit connection request.

## Principle

When Maya chooses Interested on Jo, Maya has reviewed Jo and neither has a
match yet. When Jo chooses Interested on Maya, each sees one match with the
other. Repeating a choice leaves the original choice in place. Choosing Pass
records that the person reviewed the card and never creates a match. Undoing
that Pass makes the card unreviewed again, without changing the other person's
choice. Choosing Interested afterwards creates a match if interest is mutual.
Each person initially sees the match as unseen. Maya marking it seen persists
across visits without marking it seen for Jo. Repeating that action is harmless;
an unknown or one-sided pair cannot be marked seen.
Either person can undo their own recorded choice using its receipt. Undoing
Interested removes any mutual match and its notice for both people, while
preserving the other person's interest. Choosing again gets a new receipt;
old receipts and acknowledgements cannot change the new choice or notice.
Maya can also send Jo a named request. Only Jo receives it. Accepting makes
them a mutual match. Declining leaves both people's private choices alone.
Maya cannot send Jo another copy of the declined request.

## Types

```types
external User
  A person who can choose whether they are interested in another person.

opaque Receipt
opaque Notice
opaque Request

```

## State

```state
a set of Pairs with
  a first User
  a second User
  a optional firstInterested Flag
  a optional secondInterested Flag
  a optional firstSeen Flag
  a optional secondSeen Flag
  a optional firstChoice Receipt
  a optional secondChoice Receipt
  a optional notice Notice
  a optional request Request
  a optional requestSender User
  a optional requestRecipient User
  a optional requestState String
  unique first and second

Rule: each pair stores two distinct users in account order.
Rule: a pair is a match when both choices are true.
Rule: absent seen flags mean unseen; each user may mark only their own side of a mutual match.
```

## Actions

```actions
requestConnection (user: User, other: User) : returns (status: String)
  where user and other are the same
  then
    refuses SELF_MATCH "You cannot choose your own card."
  where user and other are distinct
  then
    keep existing mutual matches, pending requests, and requests already sent by user
    otherwise store a fresh pending request from user to other
    returns status

respondToRequest (user: User, request: Request, accept: Flag) : returns (request: Request)
  where request does not belong to user as recipient or already has the opposite decision
  then
    refuses NO_CONNECTION_REQUEST "This connection request is no longer available."
  where user receives the pending request or repeats the same decision
  then
    on acceptance record two Interested choices, superseding old choice receipts, and assign a fresh unseen notice
    on decline retain the pair's choices
    retain the decision, with no changes when repeated
    returns request

choose (user: User, other: User, interested: Flag) : returns (other: User, choice: Receipt)
  where user and other are the same
  then
    refuses SELF_MATCH "You cannot choose your own card."
  where user and other are distinct
  then
    record the user's choice if absent, Interested when interested is true and Pass otherwise
    assign a unique receipt if absent and return it as choice
    assign a fresh notice when the pair becomes mutual, preserving an existing notice
    retire any outstanding request when the pair becomes mutual
    returns other, choice

undoChoice (user: User, choice: Receipt) : returns (other: User)
  where choice is not user's current recorded choice receipt
  then
    refuses NO_CHOICE "That choice is no longer available to undo."
  where choice is user's current recorded choice receipt
  then
    remove user's choice and receipt
    remove the pair's notice and both seen flags
    preserve other's choice and receipt
    returns other

markSeen (user: User, other: User, notice: Notice) : returns (other: User)
  where the pair is not a mutual match or notice is not its current notice
  then
    refuses NO_MATCH "There is no mutual match to mark as seen."
  where the pair is a mutual match with the supplied notice
  then
    set only user's seen flag to true, preserving both choices and the other user's seen flag
    returns other

undoPass (user: User, other: User) : returns (other: User)
  where user has not chosen Pass on other
  then
    refuses NO_PASS "There is no Pass to undo for this person."
  where user has chosen Pass on other
  then
    remove only user's choice and receipt about other
    preserve other's choice about user
    returns other

forget (user: User) : returns (user: User)
  where always
  then
    remove every pair involving user, including both choices, receipts, and seen flags
    returns user
```

## Queries

```queries
_connection (user: User, other: User) : one (status: String, request: Request | null)
  answers connected for a mutual match, sent for the sender of a pending or declined request, incoming for a pending recipient, and available otherwise
  returns the pending request identity for its recipient, and null for all other statuses

_incoming (user: User) : many (request: Request, other: User)
  answers the identity and sender of each pending request addressed to user

_reviewed (user: User, other: User) : optional (other: User)
  answers other if user already made a choice about other

_matches (user: User) : many (other: User, seen: Flag, notice: Notice)
  answers the other User of each pair that includes user and has two Interested choices, with user's seen flag or false when absent, and the notice identity
  legacy pairs without a notice answer a stable legacy identity derived from the unordered pair
```
