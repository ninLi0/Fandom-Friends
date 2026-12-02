# Describing

## Purpose

Give an item a public name and a short description without exposing the
private name used to save or organize it. Keep any publicly stated boundaries
with that item's description.

## Principle

An item initially has no public details. Its owner supplies the public name
"Mika" and a short introduction. Reading the item returns both, including
after a restart. Revising the details replaces both together and leaves
another item's details alone. Removing the details makes both empty again.

The item can also carry short boundary labels. Updating its introduction keeps
those labels; replacing the labels keeps the introduction. Labels on another
item are independent, and removing a description clears its labels too.

## Types

```types
external Item
  The thing being described.
external ItemList
  A list of items to clear together.
opaque Boundaries
  A list of short public boundary labels.
```

## State

```state
a set of Items with
  a name String
  a text String
  a boundaries Boundaries
```

## Actions

```actions
set (item: Item, name: String, text: String) : returns (item: Item)
  where name is blank or longer than 60 characters
  then
    refuses INVALID_DESCRIPTION_NAME "A display name must not be blank and must be at most 60 characters."
  where text is longer than 280 characters
  then
    refuses INVALID_DESCRIPTION_TEXT "A description must be at most 280 characters."
  where name and text are accepted
  then
    set the item's name to name and its text to text
    returns item

remove (item: Item) : returns (item: Item)
  where true
  then
    remove the item's description if present
    returns item

setBoundaries (item: Item, boundaries: Boundaries) : returns (item: Item)
  where boundaries has more than ten entries, a blank entry, an entry longer than 64 characters after trimming, or an entry containing a line break
  then
    refuses INVALID_BOUNDARIES "Use up to ten nonblank boundary tags of at most 64 characters each."
  where boundaries is accepted
  then
    trim the labels and keep the first spelling of each label, ignoring case
    replace the item's boundary list, preserving its name and text
    returns item

clearItems (items: ItemList) : returns (items: ItemList)
  where true
  then
    remove descriptions and boundary lists for the supplied items, leaving other items unchanged
    returns items
```

## Queries

```queries
_get (item: Item) : one (name: String, text: String)
  answers the item's public name and description
  answers empty strings for both when the item has no description
_boundaries (item: Item) : one (boundaries: Boundaries)
  answers the item's boundary labels, or an empty list when none are saved
```
