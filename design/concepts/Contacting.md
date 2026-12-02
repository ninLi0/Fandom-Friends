# Contacting

## Purpose

Let an owner keep and revise the contact methods they want to offer to others.
The surrounding application decides who may read them.

## Principle

Maya initially has no contact methods. She saves two labeled profile links and
a Discord username. Reading her details returns those methods after a restart.
Replacing them updates them together and does not change Jo's methods. Saving
an empty list and empty username clears Maya's details. Invalid details leave
her previously saved methods unchanged.

## Types

```types
external Owner
  The person whose contact methods these are.
opaque Links
  An ordered list of records, each with a label String and a url String.
```

## State

```state
a set of Owners with
  a links Links
  a discord String

Rule: each owner has at most five links, with trimmed labels of 1 to 40 characters and no control characters.
Rule: URLs are absolute HTTPS URLs of at most 2048 characters, without credentials or whitespace.
Rule: discord is empty or a trimmed username of at most 64 characters without whitespace or control characters.
```

## Actions

```actions
set (owner: Owner, links: Links, discord: String) : returns (owner: Owner)
  where links is not a list of at most five labeled links with accepted labels
  then
    refuses INVALID_CONTACT_LINKS "Add up to five links, each with a label of 1 to 40 characters."
  where a link is not an accepted HTTPS URL
  then
    refuses INVALID_CONTACT_URL "Use a full https:// profile URL without spaces or embedded login details."
  where discord is not an accepted username or empty
  then
    refuses INVALID_DISCORD "Use a Discord username of at most 64 characters, without spaces."
  where all details are accepted
  then
    replace owner's details together, trimming labels and username and normalizing URL spelling
    remove owner's stored details when both methods are empty
    returns owner
```

## Queries

```queries
_get (owner: Owner) : one (links: Links, discord: String)
  answers owner's links and Discord username
  answers an empty list and empty string when owner has no saved details
```
