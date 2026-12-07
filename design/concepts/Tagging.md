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
opaque Catalog
  Every tag with its names, source, qualifier, and how many items have it.
```

## State

```state
a set of Tags with
  a name String
  an optional zhName String

a set of Items with
  a tags set of Tags
  a favorites set of Tags

Rule: Favorites are a subset of the tags attached to an item. New attachments start unmarked.
Rule: Each attachment of a sourced fandom or character can have its own artwork for that item.
Rule: A sourced tag has an external identity and may have alternate names and a qualifier. That identity selects one tag.
Rule: A sourced character can have an initial parent. Reads and attachment ignore the character until it is published.
Rule: Defining an existing character with another parent returns that parent too, so the character can lie under several fandoms.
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

setChineseLabel (tag: Tag, zhName: String | null) : returns (tag: Tag, name: String, zhName: String | null)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where tag exists
  then
    record its Chinese name for display and search, clearing it when absent
    returns tag, name, zhName

defineSourced (source: String, name: String, aliases: Names, qualifier: String, zhName?: String | null, picture?: Picture | null) : returns (tag: Tag, name: String, zhName: String | null, picture: Picture)
  where a tag exists for source
  then
    update its picture and Chinese name when supplied
    returns tag, name, zhName, picture
  where no tag exists for source
  then
    add a new tag with source, name, aliases, qualifier, and its picture when supplied
    if the name is taken, add the qualifier or source identifier to the displayed name and keep name as an alias
    returns tag, name, zhName, picture

defineCharacter (source: String, name: String, aliases: Names, qualifier: String, zhName?: String | null, parent?: Tag | null) : returns (tag: Tag, parents: Parents, parent: Tag | null)
  where the source belongs to another type of tag
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where the source has a character
  then
    list its initial parent, then the supplied parent when that differs
    name the supplied parent, or the initial one when none is supplied
    returns tag, parents, parent
  where no tag exists for source
  then
    reserve a sourced character tag and any supplied parent, leaving the character pending
    returns tag, parents, parent

publishCharacter (tag: Tag) : returns (tag: Tag, name: String, zhName: String | null, parent: Tag | null)
  where tag is unknown or is another type of tag
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where tag is a reserved character
  then
    make the character visible by clearing its pending state
    returns tag, name, zhName, parent

rename (tag: Tag, name: String) : returns (tag: Tag)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where name is blank or longer than 64 characters
  then
    refuses INVALID_TAG_NAME "A tag name must not be blank and must be at most 64 characters."
  where another tag has name, ignoring case
  then
    refuses TAG_NAME_TAKEN "Another tag already has this name."
  where tag is known and name is accepted
  then
    set the tag's name to name
    returns tag

removeAlias (tag: Tag, name: String) : returns (tag: Tag)
  where tag is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where name is not among the tag's alternate names
  then
    refuses ALIAS_NOT_FOUND "The tag has no such alternate name."
  where name is among the tag's alternate names
  then
    remove name from the tag's alternate names
    returns tag

retag (from: Tag, to: Tag) : returns (from: Tag, to: Tag)
  where to is unknown
  then
    refuses TAG_NOT_FOUND "There is no such tag."
  where to is known
  then
    give every item that has from the tag to in its place, keeping an attachment of to the item already has
    make to a favorite of each item that had from as a favorite
    when to is a sourced fandom or character, carry from's artwork choice to to on each item that has no artwork choice for to
    otherwise discard from's artwork choices
    returns from, to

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
  with a limit, fills any places left with tags whose name is close to text of three or more letters, even when no name contains it, closest first: the same ignoring accents, spacing, and punctuation, or with a typo or two swapped letters
  orders equally ranked rows by name ignoring case, then by tag identity
_named (names: Names) : many (tag: Tag, name: String)
  answers tags with an exact stored name in names, in identity order
_withName (name: String) : many (tag: Tag, name: String)
  answers tags with the exact stored name, in identity order
_taken (name: String) : optional (tag: Tag)
  answers a tag whose name is name, ignoring case
  answers no row when no tag has that name
_catalog (withUses?: Flag) : one (tags: Catalog)
  answers every tag with its name, alternate names, source and qualifier when it has them, and how many items have it
  when withUses is false, answers zero in place of each tag's usage count
  orders tags by identity
_catalogCharacter (tag: Tag) : optional (tag: Tag)
  answers the tag identity for a published character from the catalog
_characters (names: Names, curatedNames: Names) : one (matches: Characters)
  answers published sourced characters matching normalized names, alternate names, or the first word of a multiword name, along with curated tags with the requested exact names
  orders matches by tag identity
_get (tag: Tag) : optional (name: String, zhName: String | null)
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
_cardTagsOf (item: Item) : many (tag: Tag, name: String, zhName: String | null, picture: Picture, favorite: Flag, artwork: Artwork | null)
  answers the item's tags with their names, shared pictures, favorite status, and the artwork chosen for that attachment, with the same order as the tag list
  unmarked tags are not favorites; favorites do not change tag membership or lookup results
_itemsWith (tag: Tag) : many (item: Item)
  answers the items that have the tag
  answers no rows for an unknown tag or a tag no item has
  orders rows by item identity
```
