# Teammate changes: review before integration

Reviewed December 2, 2026. This is a fetched-remote comparison, not an integration result. The working branch remains at `0c22674fe95dfd1cbe9377eb6d443037fe852067`; `origin/main` is now `47aa0158e7046a767f8eef344562cf581cb403e7`, four commits ahead. Fetching did not change the application files or discard local work. No pull, merge, rebase, stash, reset, commit, or deployment was performed. This note is the only file added by this review.

## What changed remotely

| Commit | Author | Changes |
| --- | --- | --- |
| [`23fcfd6`](https://github.com/ninLi0/Fandom-Friends/commit/23fcfd6) | Heyang Ni | Titled “simplify search UI,” but includes 22 files: search simplification **and** per-bio favorites, backend actions, API, editor state, card rendering, generated contracts, and HTTP tests. It is not a search-only cherry-pick. |
| `3d31711` | Heyang Ni | Merges the prior main containing basic matching into the preceding work. |
| [`50ac927`](https://github.com/ninLi0/Fandom-Friends/commit/50ac927) | ericni | Rebuilds the card as a foil collectible design; adds `card-styles.ts` and `skin-styles.ts`, new artwork/layouts, Google Fonts, and an application skin that follows the preview color. |
| [`47aa015`](https://github.com/ninLi0/Fandom-Friends/commit/47aa015) | ninLi0 | Merges [PR #8, ui-polish](https://github.com/ninLi0/Fandom-Friends/pull/8). |

The net change touches 28 files (1,072 insertions, 271 deletions); **21 of those files also have local edits**. Other fetched remote branches remain older than main. No separate newer remote branch was identified.

The search changes put selected chips beside the filter label, show a result count in the page, suppress suggestions until a query is entered, and guard against stale search responses, including responses after leaving the page. The new card has a 440px maximum width, edition artwork, a picture window, new lettering, and different markup. This is a significant visual change from the locally approved original card.

## Concrete integration hazards

1. **Two incompatible versions of stars.** Remote persists `favorite`, returns `Card.tags[].favorite`, calls `/bios/tags/favorite`, and uses `favoriteTagIds`. Local persists `starred`, returns `Card.tags[].starred`, calls `/bios/tags/star`, and uses `starredTagIds`; uploaded pictures require a starred tag. Pick one internal representation and adapt the other implementation. Keeping both independently would split one user preference into two states. If remote favorites have already been used in a shared database, preserve those values through migration or a deliberate compatibility read.
2. **The card DOM contract changes.** Remote replaces `.card.bio-card` and `.card-identity` with `.fan-card` and `.fc-head`. Local `pages/match.ts` queries `.card-identity` before observing a visible matched card, so taking the new renderer without updating the consumer can throw on a null heading. Local `pages/editor.ts` finds the PNG export source using `#card-preview .bio-card`, which would return null. Treat renderers and their consumers as one change.
3. **Local additions are absent from the remote renderer/editor.** Remote has no DNI boundary rendering, uploaded pictures/credits, account contact editor, or export controls. Wholesale replacement of local editor/card files would lose these. Preserve draft cloning, save sequencing, removal on unstar, pending-file guards, and all existing ownership/privacy checks.
4. **PNG fallback and CSS need matching selectors.** Local `card-export.ts` removes `.card-pictures`, `.card-avatars`, and `.card-credit` when the user chooses export without linked art. Remote uses `.fc-*` image groups, so that fallback would keep the blocked external images unless adapted. Personal-picture styles, match contact/intro presentation, the New marker, and the current Quick peek header also need visual reconciliation with the new skin. The remote `client.ts` additions must be combined with the local routing, notification polling, and header actions, not substituted for them.
5. **Stars have different visible meaning.** Remote shows catalog artwork only for favorite tags; existing cards with no favorite flags switch to edition artwork. Local stars emphasize/reorder tags while keeping catalog pictures available, and permit an optional uploaded picture. This behavior should be decided together with the card design. Neither version changes recommendation ranking.

These are concrete incompatibilities with the local work, not claims that the remote branch alone fails these local feature requirements. Remote tests were not run during this read-only review. The recorded 545 passing local tests predate integration and do not validate the remote redesign or any combined result.

## Suggested incremental integration

1. Preserve the current local work in a reviewable checkpoint before beginning integration. Choose whether to retain the approved original card or adopt the teammate's foil design; do not let a textual merge decide this product change.
2. Bring over the self-contained search behavior first: the relevant `pages/search.ts`, `tag-picker.ts`, and search CSS hunks. Adapt `drawCard`'s new optional `open` argument if retaining the current card API. The whole `23fcfd6` commit is not this increment.
3. Reconcile favorites/stars once across storage, API, specs, validators, editor state, and picture eligibility. Preserve local boundaries and pictures and any existing saved favorite data. Regenerate `generated/wire.ts` and `generated/fandom-friends.md` from the resulting authored definitions instead of manually merging generated output.
4. If adopting the new card, update its render consumers, match read observation, contact section, notification preview, export source and CORS fallback, and styles together. Retain the current notification/Undo behavior and all account-deletion cleanup. These features are not implemented by the remote work.
5. Run generation/check/build and relevant concept/HTTP tests. Browser-check the chosen card on editor, public bio, discovery, match, and Quick peek surfaces; check narrow widths, long text, multiple contacts, DNI labels, starred uploaded pictures, and PNG/text exports (including blocked external art). Recheck match visibility/read state and Undo removing notices/contact access. Update deployment/demo evidence only after the combined version is actually tested and deployed.
