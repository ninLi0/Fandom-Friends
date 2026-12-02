# F5 teammate integration — December 2, 2026

The local feature checkpoint `8adeebc` has been reconciled with teammate main
`0508b98` on `integrate/f5-beta`. The user chose the teammate's latest foil card
and page styling with the locally developed beta features retained. This note
records the resolved implementation. The first reconciliation was preserved as
`e7278f9` before merging the newer image-picker commits. It supersedes the earlier pre-integration
review of `0c22674..47aa015`. Deployment and the narrated F5 recording are still
pending. Browser QA of this combined version is incomplete.

## What was combined

The teammate changes include search simplification and per-bio favorites in
[`23fcfd6`](https://github.com/ninLi0/Fandom-Friends/commit/23fcfd6), the merge of
basic matching in `3d31711`, and the foil card/site redesign in
[`50ac927`](https://github.com/ninLi0/Fandom-Friends/commit/50ac927), merged by
[`47aa015` / PR #8](https://github.com/ninLi0/Fandom-Friends/pull/8).
The follow-up commits `4e28d7b` and `0508b98` add a Wikimedia Commons image
picker for imported tags and default artwork until favorites narrow the window.
The first commit's title, “simplify search UI,” understates its scope: it also
changed the favorite backend, API, editor, and tests. Of the remote's 28 changed
files, 21 overlapped local edits and required deliberate reconciliation.

The combined version keeps the teammate's edition artwork, picture window,
fonts, foil layouts, and page skin. Selected search filters sit beside the
filter label; suggestions wait for a query, result counts appear in the page,
and stale search responses cannot replace newer results or a departed page.

The foil card also contains the local public Do Not Interact section and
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

The latest teammate behavior shows available fandom and character artwork by
default. Starring fandoms, characters, or pairings narrows that artwork window
to those favorites. Activity tags remain starrable for emphasis and personal
uploads without narrowing the window. All selected tags remain visible as
text. Stars appear first within their category and show a star marker. A card
with no applicable artwork uses the edition artwork.
Stars do not change tag membership or recommendation scores. Do Not Interact
labels remain public statements without automatic filtering or blocking.

## Commons selections and personal uploads

The new picker searches Wikimedia Commons and stores a verified file title,
image, source, and credit on the bio’s imported tag placement as `artwork`.
The server authenticates and checks ownership and attachment before looking up
the selected file again. This leaves shared catalog pictures and other bios
unchanged. Catalog artwork and personal uploads coexist: selecting one does
not overwrite the other. Unstarring retains the catalog selection but removes
the personal upload when saved; removing the tag clears both. Saving a copy
retains both, including a selected Commons image that is currently unstarred.
Removing and re-adding the same tag before saving also clears its old Commons
selection; the save recreates that placement and reapplies the current favorite
and personal picture rather than comparing them with the deleted state.

The teammate's automatic picker opening is retained for a newly starred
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

## Validation and remaining work

- `bun run generate`, `bun run check`, and `bun run build` pass: 13 concepts,
  57 advisories, and no errors.
- The full suite passes **561 tests, 0 failures, and 3,444 assertions across
  38 files**, in 61.00 seconds. Actual stdout/stderr is saved in
  [results-f5-integration.txt](../tests/results-f5-integration.txt).
- Coverage includes canonical favorite behavior, legacy precedence and write
  normalization, retained legacy-picture visibility and cleanup, ownership,
  boundaries, matching/Undo and notices, contact privacy, account deletion, and
  exports. New regression checks cover default catalog art, selected per-bio
  art, and Commons artwork coexisting with uploads and DNI through cleanup.
  No conflict markers or unmerged index entries remained when checked.
- The combined editor saved and reloaded a favorite, bio text, and DNI list.
  A blocked external image produced the explicit PNG fallback; using that
  fallback displayed a download-started confirmation. Browser automation then
  stalled retrieving the download, so the resulting image and font fidelity
  remain unverified. Public card, search, matched contacts, notification preview,
  and responsive layout still need visual checks against the combined design.
- Native file selection remains unverified by browser automation because of
  the Chrome extension's file permission. Backend image validation/storage and
  earlier saved-image rendering/export checks remain separate evidence.
- Deployment verification, the final deployed journey check, and the narrated
  F5 recording tied to its exact commit remain pending. Account-deletion
  coordination is process-local; multiple server processes need distributed
  coordination for the same concurrency guarantee.
