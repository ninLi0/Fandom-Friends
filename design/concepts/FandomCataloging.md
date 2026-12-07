# FandomCataloging

## Purpose

Find fandoms, characters, and reusable artwork in external catalogs and collect requests for fandoms they miss.

## Principle

Someone searches for a title and sees possible matches. Looking up a chosen match
returns the work's source identity and alternate names. If the work is missing,
they can request it for review. Two requests for the same name create one
pending entry. Once someone has handled it, it is no longer pending; a new
request for the same name makes it pending again.

## Types

```types
opaque Candidates
  A list of catalog choices with their identifiers, titles, and descriptions.
opaque Aliases
  A list of alternate titles.
opaque Picture
  A licensed image with its source and credit, or an empty value.
opaque Artwork
  A picture title (a Commons file or an AniList entry) and its image, source, and credit.
opaque ArtworkChoices
  A list of Commons files or AniList entries with their images, sources, and credits, and for an AniList entry a label naming what it shows.
opaque PictureSource
  Where to search for pictures: "anilist" for AniList or "commons" for Wikimedia Commons.
```

## State

```state
a set of Requests with
  a unique normalizedName String
  a name String
  a requestedAt Date
  an optional handledAt Date

Rule: a request is pending when it has no handledAt.
```

## Actions

```actions
search (text: String) : returns (candidates: Candidates)
  where true
  then
    find the catalog's matches for text
    returns candidates

lookUp (id: String) : returns (source: String, name: String, zhName: String | null, aliases: Aliases, qualifier: String, picture: Picture)
  where the catalog has a fandom with id
  then
    read the work's source identity, names, distinguishing label, and attributed picture when available
    returns source, name, zhName, aliases, qualifier, picture
  where the catalog has no fandom with id
  then
    refuses FANDOM_NOT_FOUND "This fandom could not be found in the catalog."

lookUpCharacter (id: String) : returns (source: String, name: String, zhName: String | null, aliases: Aliases, qualifier: String)
  where the catalog has a character with id
  then
    read the character's source identity, names, and distinguishing label
    returns source, name, zhName, aliases, qualifier
  where the catalog has no character with id
  then
    refuses CHARACTER_NOT_FOUND "This character could not be found in the catalog."

searchPictures (text: String, source: PictureSource) : returns (pictures: ArtworkChoices)
  where source is anilist
  then
    find official art of anime, manga, and characters on AniList matching text, leaving out adult works
    returns pictures
  where source is commons
  then
    find reusable artwork in Wikimedia Commons matching text
    returns pictures

lookUpPicture (title: String, target: String) : returns (target: String, artwork: Artwork)
  where title identifies a reusable image on Wikimedia Commons or an AniList entry with a picture
  then
    read the picture's current image, source, and credit from the source the title names
    returns target, artwork
  where title identifies neither
  then
    refuses PICTURE_NOT_FOUND "This picture is no longer available from its source."

request (name: String) : returns (requested: Flag)
  where true
  then
    record name for review if its normalized name is new
    make the request for that normalized name pending again, requested now, if it was handled
    returns requested

handle (request: Request) : returns (request: Request)
  where request is unknown or not pending
  then
    refuses REQUEST_NOT_FOUND "There is no such pending request."
  where request is pending
  then
    mark request handled now
    returns request
```

## Queries

```queries
_pending () : many (request: Request, name: String, requestedAt: Date)
  answers every pending request with its name and when it was made
  answers no rows when nothing is pending
  orders rows by requestedAt, then by request identity
```
