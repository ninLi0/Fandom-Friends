# Matching

## Purpose

Let two people discover that they are interested in getting to know each other
while keeping each person's choice private until interest is mutual.

## Principle

When Maya chooses Interested on Jo, Maya has reviewed Jo and neither has a
match yet. When Jo chooses Interested on Maya, each sees one match with the
other. Repeating a choice leaves the original choice in place. Choosing Pass
records that the person reviewed the card and never creates a match.

## Types

```types
external User
  A person who can choose whether they are interested in another person.

```

## State

```state
a set of Pairs with
  a first User
  a second User
  a optional firstInterested Flag
  a optional secondInterested Flag
  unique first and second

Rule: each pair stores two distinct users in account order.
Rule: a pair is a match when both choices are true.
```

## Actions

```actions
choose (user: User, other: User, interested: Flag) : returns (other: User)
  where user and other are the same
  then
    refuses SELF_MATCH "You cannot choose your own card."
  where user and other are distinct
  then
    record the user's choice if absent, Interested when interested is true and Pass otherwise
    returns other
```

## Queries

```queries
_reviewed (user: User, other: User) : optional (other: User)
  answers other if user already made a choice about other

_matches (user: User) : many (other: User)
  answers the other User of each pair that includes user and has two Interested choices
```
