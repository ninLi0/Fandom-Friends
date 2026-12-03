# Illustrating

## Purpose

Keep bounded raster illustrations and credits for subjects within an item.

## Principle

Maya attaches a sketch to a subject in an item. Reading the item's pictures returns
a normalized version with its credit. Replacing that subject's picture changes
only that picture. Invalid uploads leave existing pictures unchanged. Removing
the picture or clearing the item removes it, including after restarting.

## Types

```types
external Item
  An item that carries illustrations.
external Tag
  A subject within an item.
external ItemList
  A list of items to clear together.
opaque Pictures
  An ordered list of records with tag, normalized image url, and credit.
```

## State

```state
a set of Items with
  a pictures Pictures

Rule: an item has at most five pictures, and one picture per tag.
Rule: each url is a data URL containing normalized WebP bytes of at most 256 KB and at most 1280 pixels on either side.
Rule: credit is a trimmed single line of at most 100 characters.
```

## Actions

```actions
set (item: Item, tag: Tag, data: String, credit: String) : returns (item: Item, tag: Tag)
  where data is not a decodable single-frame PNG, JPEG, or WebP up to 2 MB and 16 megapixels
  then
    refuses INVALID_PICTURE "Choose a PNG, JPEG, or WebP image up to 2 MB and 16 megapixels."
  where credit is not a single line of at most 100 characters
  then
    refuses INVALID_PICTURE_CREDIT "Use a picture credit of at most 100 characters on one line."
  where item already has five pictures and tag has no picture
  then
    refuses TOO_MANY_PICTURES "Add pictures to at most five tags in one bio."
  where the picture and credit are accepted and there is room
  then
    decode, orient, shrink, and re-encode data as WebP without metadata
    store or replace tag's picture and credit on item
    returns item, tag
remove (item: Item, tag: Tag) : returns (item: Item, tag: Tag)
  where true
  then
    remove tag's picture from item if present
    returns item, tag
clear (item: Item) : returns (item: Item)
  where true
  then
    remove all of item's pictures if present
    returns item
clearItems (items: ItemList) : returns (items: ItemList)
  where true
  then
    remove all pictures for every item in items
    returns items
retag (from: Tag, to: Tag) : returns (from: Tag, to: Tag)
  where true
  then
    on each item with a picture for from and none for to, make that picture and credit the picture for to
    on each item with pictures for both, remove the picture for from and keep the one for to
    returns from, to
forgetTag (tag: Tag) : returns (tag: Tag)
  where true
  then
    remove tag's picture from every item
    returns tag
```

## Queries

```queries
_pictures (item: Item) : many (tag: Tag, url: String, credit: String)
  answers each subject's picture and credit on item
```
