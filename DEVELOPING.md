# Developing Fandom Friends

This guide explains how to run, test, and change Fandom Friends. The app is a set of concepts, the reactions that connect them, a tag list, tests, and one page per area.

## Run it

You need [Bun](https://bun.sh) 1.4.2 and Docker Desktop (for MongoDB).

```bash
bun install
```

```bash
bun run db:up
```

```bash
bun run dev
```

Open http://localhost:3000. The tag list and the templates load by themselves on the first start.

Before you push:

```bash
bun run test
```

```bash
bun run check
```

## Testing

`bun run test` runs the concept, HTTP, host, storage, vocabulary, and export regression checks. The [latest output](tests/results-f5-submission.txt) records **729 pass, 0 fail across 57 files**. `bun run generate`, `bun run check`, and `bun run build` pass; checks cover 16 concepts with 76 advisories and no errors. Tests use temporary databases:

- `tests/concepts/` runs each concept alone: its principle, variants, and refusals.
- `tests/http/` calls endpoints the way a browser does, including authorization, refusals, matching/Undo, private contacts, public tag preferences, pictures, and account deletion.
- `tests/seed/` checks the tag list, its loader, and that every catalog picture names a real tag.
- Host/request-gate checks cover page routes and deletion coordination; export checks cover public text and safe filenames.

At the alpha (Nov 23, 2026, on a fresh clone): 440 pass, 0 fail, and `bun run check` passes for all nine concepts.

Checked on the deployed app (https://fandom-friends.mit-sdg.dev) the same day:

- The page script it serves is byte for byte the one this code builds.
- The sign-in page, the search page, an unknown handle's page, and `/health` answer.
- Signed out, the search, bio, and sharing endpoints refuse with "not signed in". Tag suggestions and public cards answer for anyone.
- Signed in, a saved bio loads with its tags, look, and pictures, and unsaved edits update the live preview.
- A displayed bio's public page shows its card, with or without a sign-in, and gives away nothing about its owner beyond the card.
- Search finds people by tag and by another name, leaves out the searcher, and says so when nobody matches.
- The editor, the search page, and the public page fit a phone-width screen without sideways scrolling.

The beta browser checks are documented in the `design/f5-*.md` notes. Saved pictures and PNG/text export were exercised, including linked-art embedding failure. At the historical alpha deployment, a malformed address such as `/u/%` received the hosting platform's error page.

## What is where

| Folder | What it holds |
| --- | --- |
| `design/concepts/` | The concept specifications. The framework checks each one against its code. |
| `design/compositions/` | What each group of endpoints does, in words, with a link to every reaction. |
| `design/types.md` | Which concept's type stands for what: a bio is a draft, a person is an account. |
| `src/concepts/<Name>/` | One class per concept (stores its state in MongoDB) and its registration. |
| `src/compositions/` | The endpoints. Each one is a reaction: a request, checks, concept actions, an answer. |
| `src/seed/vocabulary.ts` | The starter tag list, other names, groups, templates, fonts, and color schemes. |
| `src/seed/pictures.ts` | The picture of each series and character tag, by the tag's main name: a link to an image at AniList. Nothing is copied or stored. |
| `src/web/` | The pages. `pages/` has one file per page; `card.ts` draws a bio card and `card-pictures.ts` places the pictures on it; `api.ts` is the typed client; `card-styles.ts` styles the foil card; `editor-styles.ts` holds editor/tag-picker styles; `site-styles.ts` and `skin-styles.ts` style the surrounding pages; `header-actions.ts` and `header-styles.ts` implement the bell preview and account menu. |
| `src/moderation/` | Who the moderators are, the calculations over the whole tag list, and the Claude tag reviewer. |
| `src/host/` | The server: HTTP, the session cookie, and the sentence shown for each refusal. |
| `src/storage/` | The MongoDB connection, and the lock that keeps two starting servers from loading the tag list twice. |
| `tests/` | `concepts/` tests each concept alone. `http/` tests the endpoints the way a browser calls them. `seed/` tests the tag list and its loader. `storage/` tests the startup lock. `moderation/` tests the tag calculations and the Claude reviewer, against a local stand-in for the API. |
| `generated/` | Written by `bun run generate`. Never edit it by hand. |

## The concepts

| Concept | What it keeps | Used for |
| --- | --- | --- |
| Authenticating | usernames and passwords | sign-in |
| Sessioning | who a browser is signed in as | sign-in |
| Drafting | a person's saved bios, by name | several bios per person |
| Describing | a bio's public display name, short note, and boundary labels | public profile details and Do Not Interact section |
| Tagging | the tag list, bio placements, and per-placement star flags | interests and current favorites |
| FandomCataloging | pending requests for missing works | looking up fandoms in Wikidata and requesting missing ones |
| Synonymizing | which tag names mean the same tag | "Sousou no Frieren" = "Frieren" |
| Grouping | which tag lies under which | "Fern/Stark" counts as "Frieren" |
| Templating | templates, and each bio's template, font, and color scheme | a bio's look |
| Publishing | handles, the one displayed bio, and Open to New Friends | sharing and search |
| Matching | private choices, undo receipts, mutual pairs, notice identities, and each participant's seen flag | recommendations flow, Undo, and notifications |
| Contacting | optional labeled URLs and a Discord username for an owner | contact methods shared only after mutual interest |
| Illustrating | bounded normalized pictures and credits keyed by bio and tag | personal art on any tag |
| Granting | who holds a role | moderators |
| Approving | proposed changes waiting for a decision | tag suggestions |
| Reviewing | review runs and what each found | the tag review with Claude |

## The API

Every call is a `POST` under `/api` with a JSON body. The session is a cookie the browser sends by itself.

| Path | Send | Answers | Who |
| --- | --- | --- | --- |
| `/auth/register`, `/auth/sign-in` | `username`, `password` | `username` | anyone |
| `/auth/current` | | `username` | signed in |
| `/auth/sign-out` | | `signedOut` | signed in |
| `/account/delete` | `username`, `password` | `deleted`, `signedOut` | fresh credentials; also permits interrupted-deletion retry without a session |
| `/bios/list` | | `bios`: each `bio`, `name` | signed in |
| `/bios/start` | `name` | `bio` | signed in |
| `/bios/view` | `bio` | `bio`, `name`, `card`, `overrides` | the bio's owner |
| `/bios/rename` | `bio`, `name` | `bio` | the bio's owner |
| `/bios/details` | `bio`, `displayName`, `note` | `bio`, `card` | the bio's owner |
| `/bios/boundaries` | `bio`, `boundaries` | `bio`, `card` | the bio's owner |
| `/bios/discard` | `bio` | `bio` | the bio's owner |
| `/bios/tags/add`, `/bios/tags/remove` | `bio`, `tag` | `bio`, `card` | the bio's owner |
| `/bios/tags/favorite` | `bio`, `tag`, `favorite` | `bio`, `card` | the bio's owner; tag must be attached |
| `/bios/tags/picture` | `bio`, `tag`, Commons file or AniList entry `title` | `bio`, `card` | the bio's owner; imported tag must be attached |
| `/bios/pictures/set` | `bio`, `tag`, `data`, `credit` | `bio` | the bio's owner; tag must be on the bio |
| `/bios/pictures/remove` | `bio`, `tag` | `bio` | the bio's owner |
| `/bios/look/template` | `bio`, `template` | `bio`, `card` | the bio's owner |
| `/bios/look/font` | `bio`, `font` | `bio`, `card` | the bio's owner |
| `/bios/look/palette` | `bio`, `palette` | `bio`, `card` | the bio's owner |
| `/bios/look/reset` | `bio` | `bio`, `card` | the bio's owner |
| `/sharing/status` | | `sharing`: `handle`, `displayed`, `open` | signed in |
| `/sharing/claim` | `handle` | `handle` | signed in |
| `/sharing/release` | | `released` | signed in |
| `/sharing/display` | `bio` | `bio` | the bio's owner |
| `/sharing/hide` | | `bio` | signed in |
| `/sharing/open`, `/sharing/close` | | `open` | signed in |
| `/contacts/view` | | `contacts`: `links` (each `label`, `url`), `discord` | signed in; caller's details only |
| `/contacts/set` | `links`, `discord` | `contacts` | signed in; caller's details only |
| `/cards/view` | `handle` | `handle`, `card` | anyone |
| `/search` | `tags` (a list, may be empty) | `people`: each `handle`, `listedOn`, `card` | signed in |
| `/connections/card` | `handle` | `handle`, `bio`, `card`, and the viewer’s connection `status` | signed in |
| `/connections/send` | `handle`, `bio` | connection `status` | sender has a displayed bio and target is open to new friends |
| `/connections/respond` | `request`, `accept` | `saved` | recipient of the request |
| `/match/screen` | | `candidates` and `matches`, each with public cards; only mutual `matches` include `contacts`, stable `match` identity, current `notice` identity, and caller's `seen` flag | signed in |
| `/match/updates` | | `matches` with `match`, `handle`, `seen`, `notice`, and incoming `requests` with `request`, `handle` | signed in, scoped to the caller |
| `/match/seen` | `match`, `notice` | `saved` | signed in; caller's side of that current mutual-match notice only |
| `/match/choose` | `handle`, `bio`, `interested` | `saved`, `choice` (undo receipt) | signed in; both caller and target have a displayed bio open to new friends |
| `/match/undo-choice` | `choice` | `saved` | signed in; only the caller's current receipt |
| `/match/undo` | `handle`, `bio` | `saved` | legacy Pass-only endpoint; only the caller's Pass |
| `/tags/suggest` | `text`, optional `limit` | `tags`: each `tag`, `name`, `main`, `mainName`, and the main tag’s nullable `zhName` | anyone |
| `/tags/details` | `tag` | `picture`, `parents` | anyone |
| `/fandoms/pictures/search` | `text`, optional `source` (`anilist` or `commons`, the default) | `pictures`: titles, images, sources, credits, and for AniList a `label` | signed in |
| `/fandoms/search` | `text` | `candidates`: catalog titles and characters, optional `zhName` and `zhDescription`, and available picture credits | signed in |
| `/fandoms/add` | Wikidata `id` | `tag`, `picture` | signed in |
| `/characters/add` | Wikidata `id`, optional `fandomTag` | `tag`, `fandomTag` | signed in |
| `/fandoms/request` | `name` | `requested` | signed in |
| `/pairings/suggest` | `text` | `candidates`: each `name`, `characters`, and optional `zhName` | signed in |
| `/pairings/add` | `characters`: two canonical character names | `tag`: the shared pairing tag | signed in |
| `/templates/list` | | `templates` | anyone |
| `/moderation/status` | | `moderator`: true or false | signed in |
| `/moderation/tags/list` | `text`, `offset` | `tags` (each `tag`, `name`, `kind`, `otherNames`, `parents`, `members`, `source`, `qualifier`, `bios`), `total`, `offset`, `more` | a moderator |
| `/moderation/tags/rename` | `tag`, `name` | `tag` | a moderator |
| `/moderation/tags/names/add` | `tag`, `name` | `tag`, `added` | a moderator |
| `/moderation/tags/names/remove` | `tag`: the other name's own tag | `tag` | a moderator |
| `/moderation/tags/aliases/remove` | `tag`, `name` | `tag` | a moderator |
| `/moderation/tags/parents/add`, `/moderation/tags/parents/remove`, `/moderation/tags/move` | `tag`, `parent` | `tag` | a moderator |
| `/moderation/tags/merge` | `tag`, `into` | `tag`, `into` | a moderator |
| `/moderation/tags/retire` | `tag` | `tag` | a moderator |
| `/moderation/requests/list` | | `requests`: each `request`, `name`, `requestedAt` | a moderator |
| `/moderation/requests/handle` | `request` | `request` | a moderator |
| `/moderation/suggestions/list` | | `suggestions` (each `suggestion`, `kind`, `subject`, `subjectName`, `other`, `otherName`, `value`, `reason`, `proposedAt`), `review` | a moderator |
| `/moderation/suggestions/accept` | `suggestion`, and its `kind`, `subject`, `other`, `value` as listed | `suggestion` | a moderator |
| `/moderation/suggestions/dismiss` | `suggestion` | `suggestion` | a moderator |
| `/moderation/review` | | `run` | a moderator |

A `card` contains `displayName`, `note`, public `boundaries`, uploaded `pictures` (each `tag`, `url`, `credit`), `tags` (each with its ID, `name`, nullable `zhName`, default catalog `picture`, per-bio `artwork`, `favorite`, and the broader tags it lies `under`), and `look` (`template`, `layout`, `font`, `palette`). It never contains contact details. The owner's `overrides` distinguish chosen font/palette values from a template's defaults. Contact settings belong to the signed-in account, independently of bios; the HTTP API does not accept a target owner. Saving replaces all methods together, and sending `links: []` and `discord: ""` clears them. Contacting accepts at most five labeled HTTPS URLs and an optional Discord username. The Matching composition supplies these details only after checking mutual interest and a currently published bio.

A refused request answers with a status of 400, 401, 403, 404, or 409 and a body like this. Show `detail` to the person as it is.

```json
{ "error": "CONFLICT", "code": "HANDLE_REQUIRED", "detail": "Choose your link before you publish a bio." }
```

## Calling it from a page

```ts
import { api, reason, refused } from "../api.ts";

const result = await api.bios.tags.add({ bio, tag });
if (refused(result)) return say(reason(result));
draw(result.card);
```

The call names follow the paths, and TypeScript knows every input and answer.

## Changing things

- **A page:** edit its file in `src/web/pages/`, save, and reload the browser.
- **A tag, another name, or a group:** edit `src/seed/vocabulary.ts` and restart. The loader only adds; it never renames or removes. To rename or remove something already loaded, empty your local database with `docker compose down -v`, then `bun run db:up`. A deployed database has to be fixed by hand.
- **A starter character:** add it to the `characters` list in `src/seed/vocabulary.ts`. The list order determines how newly added pairings are named, so append characters to preserve that order. Pairing tags are created when a user chooses one in the editor. Previously saved pairings keep their tags and aliases.
- **An endpoint:** edit its file in `src/compositions/`, say what it does in the matching file in `design/compositions/`, then run `bun run generate` and `bun run check`.
- **A refusal message:** `applicationSentences` in `src/host/http-policy.ts`.

## Prefilled fandoms

Popular fandoms and about 20 main characters each, a character shared by several fandoms listed under each, come from Wikidata through `src/seed/prefilled-fandoms.json`, which the server loads in the background after it is ready, once per version of the file. To change the list, edit the titles in `scripts/prefill/titles.txt` (add ` => Q123` after a title to pin one of the search's results), run `bun scripts/prefill-fandoms.ts`, read the summary it prints, review the diff of the data file, and restart; answers are cached in `node_modules/.cache/fandom-prefill`, so a rerun only asks Wikidata about what changed. To keep a character out of one fandom's list, add `Title: Name` under `## Not listed under these fandoms` at the end of `scripts/prefill/titles.txt`.

After startup, the background catalog load fills bundled Chinese labels from the snapshot. A one-time upgrade looks up older imports outside that snapshot in batches of 50 Wikidata item IDs. It also fills saved pairing labels from their two character tags in the original order. A fresh database can complete this upgrade offline. A failed lookup is retried on the next start.

To check existing tags again after Wikidata publishes more translations, run `bun scripts/backfill-chinese-labels.ts` with the application's `MONGODB_URI`.

## How the editor saves

Edits stay in the browser's draft and live preview until **Save bio** or **Save & publish this bio**. **Save as new** makes a copy, Ctrl/Cmd+S saves, and the page asks before discarding unsaved changes. The editor offers six layouts (Convention poster, Side by side, Quiet notes, Con badge, Snapshot, and Ticket stub) and three fonts. **Card color** opens preset swatches and accepts a custom HEX, RGB, or HSL color.

The **Contact details** form has its own Save and Discard actions. Its draft survives switching or saving bios, and Ctrl/Cmd+S inside that form saves only contact details. Navigation warns when either form has unsaved changes. Existing matches see saved edits or removals on their next read; automatic checks on the Match page replace the contact section without discarding the intro draft.

Sharing takes two numbered steps in the editor: choose a public handle, which sets the link `/u/<handle>`, then publish one bio there. Until a bio is public, the panel shows the address as plain text and offers no **Copy link**.

A bio's saved name stays private; its display name and note are what other people see. Saved names must be unique, so **Save as new** gives a copy with the same name a `(copy)` suffix. A bio keeps its look until its owner changes it. Saving calls one endpoint per change; if a request fails midway, the draft stays unsaved, and the next save reads the server's current state before retrying.

## Starred tags, boundaries, and pictures

Stars belong to a bio's tag placements and mark current favorites: a starred tag comes first within its category and carries a star marker. Stars do not choose pictures. The foil card's picture window leads with the artwork the person chose for a tag, then shows the other fandom and character artwork. An uploaded picture shows beside its tag, starred or not. Tag membership and the approved shared-tag/shared-fandom ranking are unchanged. Do Not Interact is a separate public list in Describing: at most ten nonblank labels of 64 characters each, trimmed and deduplicated ignoring case. It does not block accounts or filter recommendations. Both features follow Save bio, Save as new, and the existing unsaved-change checks.

The canonical API/storage preference is `favorite`: `/bios/tags/favorite` accepts `bio`, `tag`, and `favorite`, and card tags expose `favorite`. Existing saved placements read `favorite ?? starred ?? false`; setting or clearing a favorite removes the legacy `starred` field. The browser draft keeps `starredTagIds` as a UI adapter for this same preference. There are no independent star/favorite states.

Clicking a tag in the editor opens its panel below the tag's group (`tagPanel` in `src/web/editor-view.ts`): the tag's picture and its status, a button that opens the picture dialog, a "Current favorite" checkbox (the star), Remove, and Done. Escape or Done closes it. Until F7 a picture needed a star and starring was the way into the picture dialog; user testing found that hard to discover, so the two are now separate. In the picture dialog, the "Upload your own" view attaches one uploaded picture to the tag, with up to five per bio, and there is no separate pictures panel. PNG, JPEG, and WebP input is bounded to 2 MB and 16 megapixels. Illustrating decodes and normalizes images to WebP, at most 1280 pixels and 256 KB, with metadata removed. Files remain local until Save; the API checks ownership and that the tag is on the bio (`TAG_NOT_ADDED` otherwise). Unstarring keeps the picture; removing a tag removes its picture on Save. Bio and account deletion clear stored pictures.

The current foil renderer and its consumers share `data-bio-card`, `data-card-content`, and `data-card-identity` hooks. Match visibility tracking, integrated contacts, uploaded pictures, boundaries, and export use this combined card. [Integration notes](design/f5-teammate-integration-notes.md) record how the card redesign and the beta features were combined.

`card-export.ts` captures only the owner's current card preview. Download PNG includes unsaved changes without saving or publishing. When the browser cannot read linked artwork directly, the export retries through the app server for AniList and Wikimedia Commons images. If the picture still cannot be embedded, **Download PNG without linked pictures** keeps uploaded art and its credits. Copy as text includes public content, stars, and boundaries. It excludes contact settings and private saved-bio names. Clipboard refusal offers selected text for manual copying.

## Matching, Undo, and Notifications

New choices require both people to have a displayed bio with **Open to New Friends** enabled. `/match/choose` checks the caller's publication in the composition and returns `409 MATCHING_CLOSED` before recording any choice when that prerequisite is missing. The Match page shows a prerequisite panel instead of the candidate stream. Closing discovery preserves existing matches, their contact details, and seen-state actions. Read-only recommendations remain public-card data; they do not grant permission to choose.

On a matched card, each profile link shows its site's logo and name when `src/web/contact-platforms.ts` knows the site (Instagram, X, Xiaohongshu and about twenty others), and a plain link symbol otherwise. The logos are single SVG paths from [Simple Icons](https://simpleicons.org) 16.40.0 (CC0-1.0), drawn in the card's ink color; they remain their owners' trademarks. The Discord row shows the Discord logo but stays plain text with a copy button, because a username has no profile address.

One Undo control handles the latest successful Pass or Interested choice until another choice or leaving Match. The server returns an opaque receipt for that exact choice. Undoing Interested withdraws that participant's choice, removes any mutual match and its notice, and makes the candidate available again if still eligible. The other participant's interest is preserved. Re-choosing gets a new receipt and, if mutual again, a fresh notice; old receipts and acknowledgements cannot alter the new state. There is no separate Unmatch control or permanent exclusion after Undo.

`src/web/match-updates.ts` polls lightweight match metadata every 15 seconds while visible and on focus/visibility return. The top-right notification bell owns the unread count and opens a compact preview; **View all notifications** opens the full page. Opening the preview keeps the current page and its Undo state. The Notifications page retains read notices for current mutual matches and links each notice to its matched card. A visible notification row or matched-card heading becomes seen after one continuous second in the foreground. Read flags are independent for each participant, and failed acknowledgements retain their marker for retry. Undoing a match removes its notice for both people; hiding the matched person's public bio also removes its card and notice from the current view.

Notice identity changes when a withdrawn match is formed again, while the matched account identity stays stable through handle/bio changes. Polling and acknowledgements are scoped to the signed-in account, and stale responses cannot mark a new notice read. The “You matched!” footer is attached only to current mutual-match cards; contact-only updates preserve the intro's text, expanded state, and focus.

## Account deletion

`/account` asks for fresh credentials and an explicit acknowledgement. `/account/delete` disables authentication, revokes all sessions, removes publication/handle state, choices/notices, contact methods, saved bios and their descriptions/boundaries, tag placements/stars, looks, and uploaded pictures. Shared vocabulary and templates remain. A completed deletion removes the password verifier and leaves a reserved username tombstone so the identity cannot be reassigned.

An interrupted deletion can be retried with the same credentials, including after its sessions have been revoked. Draft ownership remains available until associated cleanup finishes. Bulk cleanup keeps the number of concept actions constant for larger accounts. The host drains existing requests and holds later requests while deletion runs; this gate is process-local. Multiple server processes require distributed coordination before offering the same guarantee against concurrent edits recreating deleted data.

## Catalog results, artwork, and pairings

Choosing a Wikidata result creates or reuses the shared tag immediately. Saving the bio attaches it to that bio. If a work is missing, **Request a fandom** records it for team review. Moderators see the requests at `/moderate`. The team can add reviewed titles to the starter vocabulary.

Choose a character result to add it to the bio draft. A fandom result with a reusable Wikimedia Commons picture shows its picture and credit in the picker and on the bio card.

The image picker on an imported fandom or character searches AniList (anime, manga, and characters, without adult works; `src/catalog/anilist.ts`) or Wikimedia Commons. It opens on AniList and moves to Wikimedia Commons when no AniList result's name is close to the tag's name. An AniList result is titled by its kind and id, such as `AniList:anime/154587`, and is credited "Picture from AniList" with a link to its page. Its selected artwork belongs to that saved bio; saving fetches the picture again by its title on the server and verifies the source, credit, and reuse metadata. It stays distinct from personal uploads, and changing it does not overwrite an uploaded picture. Catalog artwork remains saved when unstarred; personal uploads are removed on unstar as described above.

Type a character name followed by a fandom, such as `Anna Frozen`, to find the character from that work. Shared tag suggestions use stored fandom associations. The bio editor searches Wikidata automatically after a brief typing pause and adds catalog results alongside shared tags and pairing suggestions.

Typing two character names such as `Fern Stark` suggests `Fern/Stark`. Both starter and imported characters work. Choosing a pairing creates the shared tag if needed and places it under both characters. The same tag works in discovery once the bio is saved and listed.

## Moderators and the tag review

A moderator looks after the shared tag list at `/moderate`. Only moderators see its link, **Moderate tags**, in the account menu at the top right, and the server refuses everyone else.

- **Naming moderators.** Set `MODERATORS` to usernames separated by commas, such as `MODERATORS=mod-mika,zoe`, and restart. Every start applies the list: a name added gains the role, and a name removed loses it. A name with no account yet counts as soon as someone registers it, so register the moderators' accounts before adding their names. On 6.1040 Apps, set it with the app's other environment variables.
- **The tag review.** Set `ANTHROPIC_API_KEY` to turn on **Review tags with Claude**; without it, the button says review is not set up. `TAG_REVIEW_MODEL` picks another model than `claude-opus-5-5`. A review reads the next 600 main tags in name order and sends Claude only their names, other names, kinds, parents, sources, and qualifiers, 150 at a time. A suggestion can merge two tags, add another name, move a character to a new only parent, also place it under a second work while keeping its parent, rename, or retire. It keeps at most 25 suggestions, and nothing changes until a moderator accepts one. Accepting a move is refused when the tag has gained a second parent since it was suggested, or already lies under the target. Never commit the key.
- **Trying it without a key.** `bun scripts/fake-tag-review.ts` adds a few tags with mistakes to a local database and reviews them with a scripted stand-in, so the page has suggestions. Set `MONGODB_URI` to the database the dev server uses. The script refuses any database that is not on this computer.
- **Undo.** A merge or a retirement cannot be undone, so the page asks before either.
- **What a merge or retirement does to bios.** A merge moves each bio's tag, with its star, to the tag it joins. A chosen catalog artwork moves along when that tag is an imported fandom or character and the bio chose none for it, and is dropped otherwise. An uploaded picture moves along unless the bio already has one for that tag. Retiring a tag removes it from every bio with its star, artwork, and picture. A tag with tags under it is not retired: move or retire those first.
- **Deleting a moderator's account** revokes the role. Suggestions they decided keep their name as the one who decided. Also remove the name from `MODERATORS`, or the next start grants the role to the deleted name again (nobody can sign in as it).
- **The starter list after moderation.** Every start loads `src/seed/vocabulary.ts` again. If a moderator's change makes the concepts refuse one of its links or placements, that one is skipped and logged as `Vocabulary: skipped …`, and the server still starts. The loader still adds back a starter name a moderator removed or renamed.

## Deployment on 6.1040 Apps

Follow the [course deployment guide](https://61040.github.io/fa26/resources/deploying-apps/) with these settings for this repository:

| Setting | Value |
| --- | --- |
| Repository URL | `https://github.com/ninLi0/Fandom-Friends` |
| Branch | `main` |
| Runtime | Bun; `packageManager` pins the version |
| Package directories | `.` alone |
| Build script | Leave empty; this server bundles the browser code at startup |
| Start script | `start` |
| Port | `3000` |
| Health check path | `/health` |

Add MongoDB and keep the suggested variable name **`MONGODB_URI`**, which is what `src/storage/mongo.ts` reads. Set **`PUBLIC_ORIGIN`** to the app's full HTTPS address, such as `https://your-app.mit-sdg.dev`, with no trailing slash. The platform supplies `HOST`, `PORT`, `NODE_ENV`, and the database connection string. Docker and the local `.env` are not used on the platform. Commit and push the code before selecting that commit for deployment; pushing alone does not deploy it.

This app serves its pages and API from one server. The guide's two-server plain-TypeScript example does not require changing this app to run two servers.

## Known limitations

- Reporting remains future work. Moderators can fix tags at `/moderate` but cannot act on people or bios. Public boundary labels do not implement blocking or reporting.
- If hosting more than one server process, add distributed account-deletion coordination before relying on the deletion/edit exclusion guarantee.

The original alpha checklist is preserved in [development-plan.md](development-plan.md). Stars, personal pictures, PNG/text export, and account deletion are now implemented.
