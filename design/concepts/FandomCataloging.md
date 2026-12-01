# FandomCataloging

## Purpose

Find fandoms and characters in an external catalog and collect requests for fandoms it misses.

## Principle

Someone searches for a title and sees possible matches. Looking up a chosen match
returns the work's source identity and alternate names. If the work is missing,
they can request it for review. Two requests for the same name create one
pending entry.

## Types

```types
opaque Candidates
  A list of catalog choices with their identifiers, titles, and descriptions.
opaque Aliases
  A list of alternate titles.
opaque Picture
  A licensed image with its source and credit, or an empty value.
```

## State

```state
a set of Requests with
  a unique normalizedName String
  a name String
  a requestedAt Date
```

## Actions

```actions
search (text: String) : returns (candidates: Candidates)
  where true
  then
    find the catalog's matches for text
    returns candidates

lookUp (id: String) : returns (source: String, name: String, aliases: Aliases, qualifier: String, picture: Picture)
  where the catalog has a fandom with id
  then
    read the work's source identity, names, distinguishing label, and attributed picture when available
    returns source, name, aliases, qualifier, picture
  where the catalog has no fandom with id
  then
    refuses FANDOM_NOT_FOUND "This fandom could not be found in the catalog."

lookUpCharacter (id: String) : returns (source: String, name: String, aliases: Aliases, qualifier: String)
  where the catalog has a character with id
  then
    read the character's source identity, names, and distinguishing label
    returns source, name, aliases, qualifier
  where the catalog has no character with id
  then
    refuses CHARACTER_NOT_FOUND "This character could not be found in the catalog."

request (name: String) : returns (requested: Flag)
  where true
  then
    record name for review if its normalized name is new
    returns requested
```

## Queries

```queries
```
