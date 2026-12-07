# Vocabulary

The tags and the templates are shared lists. Both are public, so reading them
requires no session.

The editor and the search box both
[suggest tags as a person types](reaction:Vocabulary.Tags.SuggestTags).
[Each suggestion](former:Vocabulary.Tags.MatchingTags) carries the main tag it
stands for, so a page can show "Sousou no Frieren (Frieren)". With a limit, the
answer prefers exact matches, then names that start with the text. The limit
can be between one and 50. An empty text without a limit answers every tag.

A search such as “Fern Frieren” can instead find
[a character under the named fandom](view:Vocabulary.Tags.QualifiedCharacters).
The answer uses the existing canonical character tag. Either name may have
more than one word and may be an alternate name.

[Tag details](reaction:Vocabulary.Tags.Details) give the tag's image when
available and [its direct parents](former:Vocabulary.Tags.TagParents).

```endpoints
Vocabulary.Tags.SuggestTags at /tags/suggest
Vocabulary.Tags.Details at /tags/details
```

```computations
mayNameCharacterAndFandom(text: String) : QualifiedCharacterQuery
  Whether the search text has more than one word.

qualifiedCharacterTags(tags: TagCatalog, placements: Placements, links: Links, text: String, limit: Number) : QualifiedCharacterTags
  The canonical characters whose name matches the start of the text and whose fandom matches the rest, up to the limit if supplied.
```

The editor [lists the templates](reaction:Vocabulary.Templates.ListTemplates):
[each with its layout, font, and color scheme](former:Vocabulary.Templates.AllTemplates),
and the default marked.

```endpoints
Vocabulary.Templates.ListTemplates at /templates/list
```
