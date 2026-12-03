# F5 starred tags and public boundaries — December 2

We added starred tags and Do Not Interact tags. Existing journey notes
already specified stars on each selected bio tag, emphasizing current favorites.
The implementation keeps the approved recommendation scoring unchanged.

We selected a separate visible boundary list rather than automatic
filtering. Do Not Interact is therefore an optional public section of each bio,
with up to ten short labels of at most 64 characters. The editor explicitly says
these labels do not block accounts or filter recommendations.

Stars belong to a tag placement in Tagging. They are independent between bios
and disappear when the tag is removed. In the integrated foil card, starred tags
move first within their category, carry a visible star, and narrow catalog
artwork to starred fandoms, characters, and pairings. Without any such stars,
available fandom and character artwork appears by default. Activity stars
provide emphasis and permit personal uploads without narrowing that window.
All selected tags remain visible as text. Personal pictures also
require a starred tag. Shared tag identity and positive membership
remain unchanged. Both setting a star and clearing it are idempotent.

The canonical public endpoint is
`/bios/tags/favorite` with `{ bio, tag, favorite }`; card tags expose `favorite`.
Existing placements use `favorite ?? starred ?? false`, preserving old saved
stars while letting an explicit canonical value take precedence. Mutations
remove the legacy field, so clearing a favorite cannot revive an old star. The
browser's `starredTagIds` is an adapter for this same preference.

Boundary labels belong to Describing alongside the public introduction, with a
separate action so editing the name/note preserves them. Labels are trimmed and
deduplicated ignoring case. Empty lists clear the section. Removing the bio's
description clears its boundaries. Concept bulk cleanup actions also remove
selected bios' stars and boundaries while preserving other bios and vocabulary.

Both editing endpoints authenticate the session and check bio ownership in the
composition before invoking concepts. Star requests canonicalize aliases and
require an attached known tag. The editor uses its existing explicit Save bio,
Save as new, live preview, and unsaved-change protection for both features.

The concept specifications, composition document, runtime contracts, and tests
were updated together to support F5 implementation and testing requirements.
Concept tests cover persistence, independence, normalization, invalid changes,
idempotence, removal, and selective cleanup. HTTP tests cover authentication,
ownership, malformed input, public visibility, retained search/recommendation
behavior, alias handling, and bio deletion. Tests also cover legacy-star
precedence/normalization and picture cleanup.
Full results: [test output](../tests/results-f5-submission.txt).
