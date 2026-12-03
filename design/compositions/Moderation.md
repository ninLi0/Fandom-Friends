# Moderation

Moderators look after the shared tag list. A moderator is an account holding
the moderator role; the MODERATORS setting names them when the server starts.
A signed-in person can [ask whether they are a moderator](reaction:Moderation.Moderators.Status),
so the page knows whether to show its link. Every other request here first
confirms the role, so anyone else is refused before anything is read or
changed.

```endpoints
Moderation.Moderators.Status at /moderation/status
```

## Tags by hand

A moderator [pages through the main tags](reaction:Moderation.Tags.ListTags),
searching by name, other name, source, or qualifier. Each tag shows its kind,
other names, parents, origin, and how many bios use it.

They can [rename a tag](reaction:Moderation.Tags.Rename) to a name no other tag
has. They [add another name](reaction:Moderation.Tags.AddName) to
[a main tag](view:Moderation.Tags.MainTag), as a tag of its own linked to it,
unless [the name is taken or the tag is not a main tag](reaction:Moderation.Tags.AddNameRefused).
[Removing another name](reaction:Moderation.Tags.RemoveName) retires that
[other name's tag](view:Moderation.Tags.OtherName); a
[main tag is refused](reaction:Moderation.Tags.RemoveNameRefused). An imported
tag's catalog names are [removed one at a time](reaction:Moderation.Tags.RemoveAlias).

A moderator [adds a parent](reaction:Moderation.Tags.AddParent) or
[removes one](reaction:Moderation.Tags.RemoveParent), or
[moves a tag](reaction:Moderation.Tags.Move) so that a new parent is its only
one. Both tags must be [main tags](view:Moderation.Tags.MainTags), or
[the request is refused](reaction:Moderation.Tags.AddParentRefused)
([also for a move](reaction:Moderation.Tags.MoveRefused)).

[Merging](reaction:Moderation.Tags.Merge) makes one tag another name of a
second, and its own other names follow it. Both must be
[tags in the list](view:Moderation.Tags.KnownTags), or
[the merge is refused](reaction:Moderation.Tags.MergeRefused). The merged tag's
bios [now hold the tag it joined](reaction:Moderation.Cascades.MergedTagMovesItsBios),
and the tags under it [move under that tag](reaction:Moderation.Cascades.MergedTagMovesItsMembers).
On each bio, a star on the merged tag stars the tag it joined. A chosen catalog
artwork moves along when the tag it joined is an imported fandom or character
and the bio chose none for it, and is dropped otherwise. The bio's uploaded
picture moves too, unless the bio already has one for that tag (see Pictures).

[Retiring a tag](reaction:Moderation.Tags.Retire) removes it from every bio,
with each bio's star, chosen artwork, and uploaded picture for it.
A retired main tag [takes its other names with it](reaction:Moderation.Cascades.RetiredTagTakesItsOtherNames),
a retired other name [stops pointing at its main tag](reaction:Moderation.Cascades.RetiredTagLosesItsLink),
and [its placements go](reaction:Moderation.Cascades.RetiredTagLeavesItsPlacements).
A tag that [still has main tags under it](view:Moderation.Tags.HasMembers), directly
or under one of its other names, [is not retired](reaction:Moderation.Tags.RetireRefused):
the moderator moves or retires those first, so no tag is left without its parent.
Neither a merge nor a retirement can be undone. Each answers after these
reactions finish.

```endpoints
Moderation.Tags.ListTags at /moderation/tags/list
Moderation.Tags.Rename at /moderation/tags/rename
Moderation.Tags.AddName at /moderation/tags/names/add
Moderation.Tags.AddNameRefused at /moderation/tags/names/add
Moderation.Tags.RemoveName at /moderation/tags/names/remove
Moderation.Tags.RemoveNameRefused at /moderation/tags/names/remove
Moderation.Tags.RemoveAlias at /moderation/tags/aliases/remove
Moderation.Tags.AddParent at /moderation/tags/parents/add
Moderation.Tags.AddParentRefused at /moderation/tags/parents/add
Moderation.Tags.RemoveParent at /moderation/tags/parents/remove
Moderation.Tags.Move at /moderation/tags/move
Moderation.Tags.MoveRefused at /moderation/tags/move
Moderation.Tags.Merge at /moderation/tags/merge
Moderation.Tags.MergeRefused at /moderation/tags/merge
Moderation.Tags.Retire at /moderation/tags/retire
Moderation.Tags.RetireRefused at /moderation/tags/retire
```

## Fandom requests

A moderator [lists the fandoms people asked for](reaction:Moderation.Requests.ListRequests),
[oldest first](former:Moderation.Requests.PendingRequests), and
[marks one handled](reaction:Moderation.Requests.HandleRequest) once they have
dealt with it. Asking again for the same name makes it pending again.

```endpoints
Moderation.Requests.ListRequests at /moderation/requests/list
Moderation.Requests.HandleRequest at /moderation/requests/handle
```

## Suggestions and the tag review

A moderator [starts a tag review](reaction:Moderation.Review.StartReview). It is
refused when the server has no Claude API key, or
[while another review runs](reaction:Moderation.Review.StartReviewRefused).
After the answer, the server begins the review in a flow of its own, so the
request does not wait for Claude. The review
[reads the next part of the tag list](reaction:Moderation.Review.StartedReviewReadsTheTags),
after where the last one stopped, and sends Claude only the tags: names, other
names, kinds, parents, sources, and qualifiers. Nothing about people or bios
is sent. Each finding that names known tags and still changes something
[becomes a pending suggestion](reaction:Moderation.Review.FindingsBecomeSuggestions),
unless the same change was suggested before. A dismissed suggestion does not
come back.

The page [lists the pending suggestions](reaction:Moderation.Suggestions.ListSuggestions),
[each with its tags' names](former:Moderation.Suggestions.PendingSuggestions),
and [the latest review](former:Moderation.Suggestions.LatestReview).
Accepting makes the change through the same actions as the hand-made change,
then records who accepted it, all in one request. The page sends the change it
shows, and the suggestion must [still be pending and propose exactly that](view:Moderation.Suggestions.PendingSuggestion).
There is one declaration per kind of change, so the decision can wait for the
change's reactions: [merge](reaction:Moderation.Suggestions.AcceptMerge),
[add another name](reaction:Moderation.Suggestions.AcceptName),
[move](reaction:Moderation.Suggestions.AcceptMove) under a new only parent,
[place under one more parent](reaction:Moderation.Suggestions.AcceptPlace) while keeping
the ones it has (a character in two works, as adding a parent by hand does),
[rename](reaction:Moderation.Suggestions.AcceptRename), and
[retire](reaction:Moderation.Suggestions.AcceptRetire). A suggestion that is
unknown, decided, different from what the page showed, or about a tag that is
gone or no longer a main tag, or a retirement of a tag that still has tags
under it, [is refused](reaction:Moderation.Suggestions.AcceptRefused). A move
replaces every parent, so it is also refused unless it
[still fits the tag list](view:Moderation.Suggestions.StillFits) as it is now:
the tag has at most one parent, that parent is not the target, and the target
does not lie under the tag. A tag moved by hand to another single parent since
the suggestion still passes, and accepting moves it again. If the change
itself is refused, the suggestion stays pending. A moderator can also
[dismiss a suggestion](reaction:Moderation.Suggestions.Dismiss).

```endpoints
Moderation.Review.StartReview at /moderation/review
Moderation.Review.StartReviewRefused at /moderation/review
Moderation.Suggestions.ListSuggestions at /moderation/suggestions/list
Moderation.Suggestions.AcceptMerge at /moderation/suggestions/accept
Moderation.Suggestions.AcceptName at /moderation/suggestions/accept
Moderation.Suggestions.AcceptMove at /moderation/suggestions/accept
Moderation.Suggestions.AcceptPlace at /moderation/suggestions/accept
Moderation.Suggestions.AcceptRename at /moderation/suggestions/accept
Moderation.Suggestions.AcceptRetire at /moderation/suggestions/accept
Moderation.Suggestions.AcceptRefused at /moderation/suggestions/accept
Moderation.Suggestions.Dismiss at /moderation/suggestions/dismiss
```

```computations
tagReviewList(tags: TagCatalog, placements: Placements, links: Links, text: String, offset: Number) : TagReviewPage
  One page of 25 main tags whose name, other names, source, or qualifier contains text, ignoring case, in name order. Each has its kind, other names, parents, how many tags lie directly under it, its source and qualifier, and how many bios use it under any of its names.

reviewVocabulary(tags: TagCatalog, placements: Placements, links: Links, after: String) : ReviewVocabulary
  The next 600 main tags in name order after the key after, starting over at the first when there are none, each with only its names, kind, parents, source, and qualifier. Also the fandoms and parents a finding may point to.

proposalCheck(kind: String, subject: Tagging.Tag, other: Tagging.Tag, value: String, reason: String, tags: TagCatalog, placements: Placements, links: Links) : ProposalCheck
  Whether a proposed change names known tags and would change something: a merge of two main tags of one kind, another name no tag has, a move of a tag that is not a pairing to a different only parent that does not lie under it, another parent for a tag that is not a pairing, which it does not already lie under and which does not lie under it, a new acceptable name no other tag has, or the retirement of a known tag with no main tag directly under it.
```
