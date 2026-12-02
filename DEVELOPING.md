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

`bun run test` runs 440 tests in 20 files, in about 90 seconds:

- `tests/concepts/` runs each concept alone: its principle, variants, and refusals.
- `tests/http/` calls all 27 endpoints the way a browser does, including who may call each one and what a refusal says.
- `tests/seed/` checks the tag list, its loader, and that every picture names a real tag.

Results at the alpha (Nov 23, 2026, on a fresh clone): 440 pass, 0 fail, and `bun run check` passes for all nine concepts.

Checked on the deployed app (https://fandom-friends.mit-sdg.dev) the same day:

- The page script it serves is byte for byte the one this code builds.
- The sign-in page, the search page, an unknown handle's page, and `/health` answer.
- Signed out, the search, bio, and sharing endpoints refuse with "not signed in". Tag suggestions and public cards answer for anyone.
- Signed in, a saved bio loads with its tags, look, and pictures, and unsaved edits update the live preview.
- A displayed bio's public page shows its card, with or without a sign-in, and gives away nothing about its owner beyond the card.
- Search finds people by tag and by another name, leaves out the searcher, and says so when nobody matches.
- The editor, the search page, and the public page fit a phone-width screen without sideways scrolling.

Not covered: there are no automated browser tests, so the pages are checked by hand. On the deployed app, a malformed address such as `/u/%` gets the hosting platform's error page, not ours.

## What is where

| Folder | What it holds |
| --- | --- |
| `design/concepts/` | The concept specifications. The framework checks each one against its code. |
| `design/compositions/` | What each group of endpoints does, in words, with a link to every reaction. |
| `design/types.md` | Which concept's type stands for what: a bio is a draft, a person is an account. |
| `src/concepts/<Name>/` | One class per concept (stores its state in MongoDB) and its registration. |
| `src/compositions/` | The endpoints. Each one is a reaction: a request, checks, concept actions, an answer. |
| `src/seed/vocabulary.ts` | The Frieren tag list, other names, groups, templates, fonts, and color schemes. |
| `src/seed/pictures.ts` | The picture of each series and character tag, by the tag's main name: a link to an image at AniList. Nothing is copied or stored. |
| `src/web/` | The pages. `pages/` has one file per page; `card.ts` draws a bio card, `mvp-card.ts` writes it, `card-styles.ts` holds its look and `card-pictures.ts` places the pictures on it; `api.ts` is the typed client; `editor-styles.ts` holds the scoped editor and shared card/tag-picker styles, `site-styles.ts` the top bar, sign-in page and search page styles, and `skin-styles.ts` restyles all of those pages to match the card. |
| `src/host/` | The server: HTTP, the session cookie, and the sentence shown for each refusal. |
| `src/storage/` | The MongoDB connection, and the lock that keeps two starting servers from loading the tag list twice. |
| `tests/` | `concepts/` tests each concept alone. `http/` tests the endpoints the way a browser calls them. `seed/` tests the tag list and its loader. `storage/` tests the startup lock. |
| `generated/` | Written by `bun run generate`. Never edit it by hand. |

## The concepts

| Concept | What it keeps | Used for |
| --- | --- | --- |
| Authenticating | usernames and passwords | sign-in |
| Sessioning | who a browser is signed in as | sign-in |
| Drafting | a person's saved bios, by name | several bios per person |
| Describing | a bio's public display name and short note | public profile details |
| Tagging | the tag list, and which bio has which tag | a bio's tags |
| FandomCataloging | pending requests for missing works | looking up fandoms in Wikidata and requesting missing ones |
| Synonymizing | which tag names mean the same tag | "Sousou no Frieren" = "Frieren" |
| Grouping | which tag lies under which | "Fern/Stark" counts as "Frieren" |
| Templating | templates, and each bio's template, font, and color scheme | a bio's look |
| Publishing | handles, the one displayed bio, and Open to New Friends | sharing and search |

## The API

Every call is a `POST` under `/api` with a JSON body. The session is a cookie the browser sends by itself.

| Path | Send | Answers | Who |
| --- | --- | --- | --- |
| `/auth/register`, `/auth/sign-in` | `username`, `password` | `username` | anyone |
| `/auth/current` | | `username` | signed in |
| `/auth/sign-out` | | `signedOut` | signed in |
| `/bios/list` | | `bios`: each `bio`, `name` | signed in |
| `/bios/start` | `name` | `bio` | signed in |
| `/bios/view` | `bio` | `bio`, `name`, `card`, `overrides` | the bio's owner |
| `/bios/rename` | `bio`, `name` | `bio` | the bio's owner |
| `/bios/details` | `bio`, `displayName`, `note` | `bio`, `card` | the bio's owner |
| `/bios/discard` | `bio` | `bio` | the bio's owner |
| `/bios/tags/add`, `/bios/tags/remove` | `bio`, `tag` | `bio`, `card` | the bio's owner |
| `/bios/tags/favorite` | `bio`, `tag`, `favorite` | `bio`, `card` | the bio's owner |
| `/bios/tags/picture` | `bio`, `tag`, Commons file `title` | `bio`, `card` | the bio's owner |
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
| `/cards/view` | `handle` | `handle`, `card` | anyone |
| `/search` | `tags` (a list, may be empty) | `people`: each `handle`, `listedOn`, `card` | signed in |
| `/match/screen` | | `candidates` and `matches`, each with public cards | signed in |
| `/match/choose` | `handle`, `bio`, `interested` | `saved` | signed in |
| `/tags/suggest` | `text`, optional `limit` | `tags`: each `tag`, `name`, `main`, `mainName` | anyone |
| `/tags/details` | `tag` | `picture`, `parents` | anyone |
| `/fandoms/search` | `text` | `candidates`: catalog titles, characters, and available picture credits | signed in |
| `/fandoms/pictures/search` | `text` | `pictures`: each Commons file `title` and credited `picture` | signed in |
| `/fandoms/add` | Wikidata `id` | `tag`, `picture` | signed in |
| `/characters/add` | Wikidata `id`, optional `fandomTag` | `tag`, `fandomTag` | signed in |
| `/fandoms/request` | `name` | `requested` | signed in |
| `/pairings/suggest` | `text` | `candidates`: each `name`, `characters` | signed in |
| `/pairings/add` | `characters`: two canonical character names | `tag`: the shared pairing tag | signed in |
| `/templates/list` | | `templates` | anyone |

A `card` contains `displayName`, `note`, `tags` (each with `name`, `favorite`, default `picture`, per-bio `artwork`, and the broader tags it lies `under`), and `look` (`template`, `layout`, `font`, `palette`). The owner's `overrides` distinguish chosen font/palette values from a template's defaults.

A refused request answers with a status of 400, 401, 404, or 409 and a body like this. Show `detail` to the person as it is.

```json
{ "error": "CONFLICT", "code": "HANDLE_REQUIRED", "detail": "Claim a handle before you display a bio." }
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

## How the editor saves

Edits stay in the browser's draft and live preview until **Save bio** or **Save & display this bio**. **Save as new** makes a copy, Ctrl/Cmd+S saves, and the page asks before discarding unsaved changes. The editor offers three layouts (Convention poster, Side by side, and Quiet notes) and three fonts. **Card color** opens preset swatches and accepts a custom HEX, RGB, or HSL color.

Choosing a Wikidata result creates or reuses the shared tag immediately. Saving the bio attaches it to that bio. If a work is missing, **Request a fandom** records it for team review. To see requests in MongoDB, run `db.getCollection("fandomcataloging.requests").find().sort({ requestedAt: 1 })` in the app database. The team can add reviewed titles to the starter vocabulary.

Choose a character result to add it to the bio draft. A fandom result with a reusable Wikimedia Commons picture shows its picture and credit in the picker. Selecting an earlier fandom result again can save its picture to the shared tag. Without stars, the card shows available fandom and character artwork within the layout's picture limit. Star one or more tags to show artwork only for those tags, then save to keep the choice.

Starring an imported fandom or character without artwork opens a Wikimedia Commons image search. **Image** on a starred imported tag opens the picker again. The selected file previews on the draft, and saving verifies its credit and license before attaching it to that bio.

Typing two character names such as `Fern Stark` suggests `Fern/Stark`. Both starter and imported characters work. Choosing a pairing creates the shared tag if needed and places it under both characters. The same tag works in discovery once the bio is saved and listed.

A bio's saved name stays private; its display name and note are what other people see. Saved names must be unique, so **Save as new** gives a copy with the same name a `(copy)` suffix. A bio keeps its look until its owner changes it. Saving calls one endpoint per change; if a request fails midway, the draft stays unsaved, and the next save reads the server's current state before retrying.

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

## What is left after the alpha

- **Personal picture uploads.** Bios use catalog and Wikimedia Commons artwork for tags.
- **More curated tags and pictures.** Add curated tags in `src/seed/vocabulary.ts` and optional pictures in `src/seed/pictures.ts`. `tests/seed/Pictures.test.ts` checks that each picture names a real starter tag.
- **Reporting a card.** The description on a bio is free text and nothing filters it.
- **The tag list.** A second person should review every name in `src/seed/vocabulary.ts`.
- **The beta's features.** For You, Pass undo, PNG export with copy as text, and account deletion are scheduled in `development-plan.md` and not built.
