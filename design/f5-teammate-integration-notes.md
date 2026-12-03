# F5 integration — December 2, 2026

The beta combines our feature work with the team's foil card and page styling.
This note records how the two were reconciled.

## What was combined

The team's changes include search simplification and per-bio favorites, basic
matching, and the foil card/site redesign. Follow-up changes add an image
picker for imported tags and default artwork until favorites narrow the window.

The combined version keeps the team's edition artwork, picture window,
fonts, foil layouts, and page skin. Selected search filters sit beside the
filter label; suggestions wait for a query, result counts appear in the page,
and stale search responses cannot replace newer results or a departed page.

The foil card also contains the public Do Not Interact section and
uploaded pictures with credits. Mutual matches retain their integrated
**You matched!** contact list and optional editable intro, rather than adding a
separate card below. The bell's Quick peek and full Notifications page, private
contacts, Undo behavior, and account deletion remain implemented. The editor
retains explicit saving, copies, unsaved-change handling, picture processing
guards, and PNG/text export.

## One favorite preference

Tagging now uses `favorite` as the canonical placement field and
`setFavorite({ item, tag, favorite })`, returning `{ item, tag }`.
The public edit endpoint is `/bios/tags/favorite`; card tags expose `favorite`.
Existing saved placements remain compatible through
`favorite ?? starred ?? false`. An explicit canonical value takes precedence;
setting or clearing the preference removes the older `starred` field. Clearing
also removes any attached uploaded picture. There is one logical boolean.
The browser draft's `starredTagIds` is a UI adapter, not a second preference.

The card shows available fandom and character artwork by
default. Starring fandoms, characters, or pairings narrows that artwork window
to those favorites. Activity tags remain starrable for emphasis and personal
uploads without narrowing the window. All selected tags remain visible as
text. Stars appear first within their category and show a star marker. A card
with no applicable artwork uses the edition artwork.
Stars do not change tag membership or recommendation scores. Do Not Interact
labels remain public statements without automatic filtering or blocking.

## Catalog artwork and personal uploads

The picture dialog searches AniList or Wikimedia Commons and stores a verified title,
image, source, and credit on the bio’s imported tag placement as `artwork`.
The server authenticates and checks ownership and attachment before looking up
the selected picture again. This leaves shared catalog pictures and other bios
unchanged. Catalog artwork and personal uploads coexist: selecting one does
not overwrite the other. Unstarring retains the catalog selection but removes
the personal upload when saved; removing the tag clears both. Saving a copy
retains both, including selected catalog artwork that is currently unstarred.
Removing and re-adding the same tag before saving also clears its old catalog
selection; the save recreates that placement and reapplies the current favorite
and personal picture rather than comparing them with the deleted state.

The automatic picker opening is retained for a newly starred
imported tag without artwork; an existing personal upload suppresses it.
Picture add, replace, remove, and credit controls are disabled while a file is
being read, so overlapping picture edits cannot silently discard a selection.

## Card integration and exports

The renderer and its consumers now share `data-bio-card`, `data-card-content`,
and `data-card-identity` hooks. Matching's visible-card acknowledgement, the
integrated contact section, and PNG export locate the new foil markup through
those hooks. The editor maps canonical API favorites into its draft state and
preserves boundaries and uploaded pictures through saving and copying.

PNG export captures the current preview, including unsaved edits, and embeds
the fonts used by that card rather than silently substituting system fonts. The explicit
fallback for unavailable or CORS-blocked linked artwork has been adapted to the
new picture markup; it omits linked pictures while retaining personal uploads
and credits. Copy as text retains stars and public boundaries, excludes private
contact settings and saved-bio names, and offers manual copying when clipboard
access fails. Generated wire/document artifacts were regenerated from the
reconciled authored definitions.

## Validation

- `bun run generate`, `bun run check`, and `bun run build` pass: 16 concepts,
  76 advisories, and no errors.
- The full suite passes **729 tests, 0 failures, across 57 files**
  ([test output](../tests/results-f5-submission.txt)).
- Coverage includes canonical favorite behavior, legacy precedence and write
  normalization, retained legacy-picture visibility and cleanup, ownership,
  boundaries, matching/Undo and notices, contact privacy, account deletion, and
  exports. New regression checks cover default catalog art, selected per-bio
  art, and Commons artwork coexisting with uploads and DNI through cleanup.
- The combined editor saved and reloaded a favorite, bio text, and DNI list.
  A blocked external image produced the explicit PNG fallback.
- Account-deletion coordination is process-local; multiple server processes
  need distributed coordination for the same concurrency guarantee.
