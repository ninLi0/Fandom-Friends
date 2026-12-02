# Tagging

## Purpose

Let items be found by what they are about, so that nobody has to read through
every item to find the relevant ones.
An item's starred tags emphasize the topics its owner currently favors.

## Principle

A tag named "Frieren" is defined and added to two items. Asking which items
have that tag returns exactly those two, and asking for one item's tags
returns "Frieren" with its name. Adding the same tag to the same item again is
refused. Removing the tag from one item leaves the other item as it was.
Renaming the tag changes the name every item shows and keeps it on those
items. Retiring the tag removes it from every item.

Starring a tag on one item highlights that placement alone. The same tag on
another item stays unstarred, and lookup still returns both items. Unstarring
preserves the tag; removing and later re-adding the tag starts unstarred.

The canonical placement preference is `favorite`. Existing placements that only
carry the older `starred` field retain their state: reads use
`favorite ?? starred ?? false`. Setting the preference clears the older field,
including when clearing a favorite, so a prior star cannot reappear. This is one
logical boolean, not two independent preferences.

## Types

```types
external Item
  The thing a tag is added to.
external ItemList
  A list of items to clear together.
opaque Names
  A list of tag names.
opaque Parents
  A list of parent tag identities.
opaque Characters
  Character identities with stored names and alternate names.
opaque Picture
  An image with its source and credit, or an empty value.
opaque Artwork
  A chosen Commons file title and its image, source, and credit.
```

## State

```state
a set of Tags with
  a name String

a set of Items with
  a tags set of Tags
  a favorites set of Tags

Rule: Favorites are a subset of the tags attached to an item. New attachments start unmarked.
Rule: Each attachment of a sourced fandom or character can have its own artwork for that item.
Rule: A sourced tag has an external identity and may have alternate names. That identity selects one tag.
Rule: A sourced character can have an initial parent. Reads and attachment ignore the character until it is published.
```

## Actions

```actions
define (name: String) : returns (tag: Tag)
  where name is blank or longer than 64 characters
  then
    refuses INVALID_TAG_NAME "A tag name must not be blank and must be at most 64 characters."
  where name is accepted
  then
    add a new tag with name
    returns tag

defineSourced (source: String, name: String, aliases: Names, qualifier: String, picture?: Picture | null) : returns (tag: Tag, name: String, picture: Picture)
  where a tag exists for source
  then
    update its picture when supplied
    returns tag, name, picture
  where no tag exists for source
  then
    add a new tag with source, name, aliases, and its picture when supplied
    if the name is taken, add the qualifier or source identifier to the displayed name and keep name as an alias
    returns tag, name, picture

defineCharacter (source: String, name: String, aliases: Names, qualifier: String, parent?: Tag | null) : returns (tag: Tag, parents: Parents)
  where the source belongs to another type of tag
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where the source has a character
  then
    returns tag, parents
  where no tag exists for source
  then
    reserve a sourced character tag and any supplied parent, leaving the character pending
    returns tag, parents

publishCharacter (tag: Tag) : returns (tag: Tag, name: String, parent: Tag | null)
  where tag is unknown or is another type of tag
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where tag is a reserved character
  then
    make the character visible by clearing its pending state
    returns tag, name, parent

rename (tag: Tag, name: String) : returns (tag: Tag)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where name is blank or longer than 64 characters
  then
    refuses INVALID_TAG_NAME "A tag name must not be blank and must be at most 64 characters."
  where tag is known and name is accepted
  then
    set the tag's name to name
    returns tag

retire (tag: Tag) : returns (tag: Tag)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where tag is known
  then
    remove tag, and remove it and its artwork choice from every item
    returns tag

add (item: Item, tag: Tag) : returns (item: Item, tag: Tag)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where tag is already among item's tags
  then
    refuses TAG_ALREADY_ADDED "The item already has this tag."
  where tag is known and not among item's tags
  then
    add tag to item's tags
    returns item, tag

remove (item: Item, tag: Tag) : returns (item: Item, tag: Tag)
  where tag is not among item's tags
  then
    refuses TAG_NOT_ADDED "The item does not have this tag."
  where tag is among item's tags
  then
    remove tag from item's tags and favorites and discard its artwork choice
    returns item, tag

setFavorite (item: Item, tag: Tag, favorite: Flag) : returns (item: Item, tag: Tag)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where tag is not among item's tags
  then
    refuses TAG_NOT_ADDED "The item does not have this tag."
  where tag is among item's tags
  then
    set whether tag is among item's favorites to favorite
    repeated requests preserve the requested state
    returns item, tag

clearItems (items: ItemList) : returns (items: ItemList)
  where true
  then
    remove tag placements and stars for the supplied items, leaving the tag vocabulary and other items unchanged
    returns items

setArtwork (item: Item, tag: Tag, artwork: Artwork) : returns (item: Item, tag: Tag)
  where tag is a sourced fandom or character attached to item
  then
    save artwork on that attachment
    returns item, tag
  where tag is not a sourced fandom or character attached to item
  then
    refuses ARTWORK_TAG_UNAVAILABLE "Choose an imported fandom or character attached to this bio."
```

## Queries

```queries
_suggest (text: String, limit?: Number | null) : many (tag: Tag, name: String)
  answers the tags whose name or alternate name contains text, ignoring case
  answers every tag when text is empty and there is no limit, and no rows when no name contains text
  without a limit, orders rows by name ignoring case, then by name, then by tag identity
  with a limit, returns at most that many rows, with one matching name per tag and exact matches before prefixes, followed by other matches
  orders equally ranked rows by name ignoring case, then by tag identity
_named (names: Names) : many (tag: Tag, name: String)
  answers tags with an exact stored name in names, in identity order
_withName (name: String) : many (tag: Tag, name: String)
  answers tags with the exact stored name, in identity order
_catalogCharacter (tag: Tag) : optional (tag: Tag)
  answers the tag identity for a published character from the catalog
_characters (names: Names, curatedNames: Names) : one (matches: Characters)
  answers published sourced characters matching normalized names, alternate names, or the first word of a multiword name, along with curated tags with the requested exact names
  orders matches by tag identity
_get (tag: Tag) : optional (name: String)
  answers the tag's name
  answers no row for an unknown tag
_picture (tag: Tag) : optional (picture: Picture)
  answers the tag's picture when available
_artworkTarget (item: Item, tag: Tag) : optional (tag: Tag)
  answers tag when it is a sourced fandom or character attached to item
_tagsOf (item: Item) : many (tag: Tag, name: String)
  answers the item's tags with their names
  answers no rows when the item has no tags
  orders rows by name ignoring case, then by name, then by tag identity
_cardTagsOf (item: Item) : many (tag: Tag, name: String, picture: Picture, favorite: Flag, artwork: Artwork | null)
  answers the item's tags with their names, shared pictures, favorite status, and the artwork chosen for that attachment, with the same order as the tag list
  unmarked tags are not favorites; favorites do not change tag membership or lookup results
_itemsWith (tag: Tag) : many (item: Item)
  answers the items that have the tag
  answers no rows for an unknown tag or a tag no item has
  orders rows by item identity
```
