# Development plan

## Stages

| Date | Stage | What we deliver |
|---|---|---|
| Wed Nov 18 | Setup | The app is deployed. Sign-in works. The Frieren tag list is loaded. |
| Fri Nov 20 | Concepts | The alpha's five concepts pass their tests: Tagging, Synonymizing, Grouping, Templating, and Publishing. The bio editor shows a live preview. |
| **Mon Nov 23** | **F4 alpha (checkpoint)** | A person can sign in, build a bio from Frieren tags, pick one of three templates with a font and color scheme, save several bios, display one of them at a link, turn on Open to New Friends, and search the displayed bios by tag. |
| Wed Nov 25 | Discovery | For You, Pass with undo, and private interest with matching. |
| **Wed Dec 2** | **F5 beta (checkpoint)** | Stars, pictures, PNG/text export, account deletion, matching, private contacts, persistent notifications, prefilled fandoms, typo-tolerant tag search, and the moderators page. |
| Before Dec 7 | User testing | User testing for F6. We fix the top problems before F7. |
| Dec 7 and 9 | F6 and F7 | Testing write-up, then the demo and report. |

Thanksgiving is November 26, so the discovery work is due the day before. This plan has no in-app chat and no reporting flow.

## Current beta progress (Dec 2)

The beta includes the planned matching, starred tags, picture upload, PNG/text export, and account deletion work, plus private contacts, public Do Not Interact labels, a persistent Notifications page, prefilled fandoms, typo-tolerant tag search, a moderators page, and three more card layouts. The team's foil card and site design are kept alongside these features. [Integration decisions](design/f5-teammate-integration-notes.md).

| Feature | Status | Design and validation |
| --- | --- | --- |
| Recommendations and mutual matching | Implemented, with shared-interest explanations and both participants' Open to New Friends prerequisite | [Matching composition](design/compositions/Matching.md) |
| Undo and notifications | One Undo control for the latest Pass or Interested; undoing interest removes the mutual match and its notices. Notifications retains read notices for current matches and owns the unread count. | [Notifications increment](design/f5-notifications-notes.md) |
| Contact methods | Optional account-level URLs and Discord; owner and mutual-match access only | [Contact increment](design/f5-contacts-notes.md) |
| Starred favorites and DNI | Per-bio favorites select catalog artwork and support personal pictures; separate public boundaries; neither changes recommendation scoring/filtering | [Tag preferences](design/f5-tag-preferences-notes.md) |
| Personal pictures | Up to five pictures per bio, attached to starred tags; validation, normalization, persistence, cleanup, and saved rendering checked | [Pictures and export](design/f5-pictures-export-notes.md) |
| PNG and text export | Exports the live preview. Explicit fallback omits linked artwork when embedding fails and retains uploaded art. | [Pictures and export](design/f5-pictures-export-notes.md) |
| Account deletion | Removes account content and sessions, reserves the username, supports interrupted-deletion retry | [Account deletion](design/f5-account-deletion-notes.md) |
| More fandoms | Starter vocabulary expanded; Wikidata lookup and character/pairing additions implemented. Popular fandoms and their main characters from Wikidata load in the background when the server starts. | [Fandoms composition](design/compositions/Fandoms.md), [moderation notes](design/f5-moderation-notes.md) |
| Typo-tolerant tag search | The tag search still finds a tag when the typed name has a small typo | [Moderation notes](design/f5-moderation-notes.md) |
| Moderators and the tag review | `/moderate` page for fixing tags and reading fandom requests. An optional review with Claude proposes fixes; nothing changes until a moderator accepts one. | [Moderation composition](design/compositions/Moderation.md) |
| Card layouts | Six layouts, adding Con badge, Snapshot, and Ticket stub; shorter pages on a phone | [DEVELOPING.md](DEVELOPING.md#how-the-editor-saves) |

The [latest test output](tests/results-f5-submission.txt) records 729 passing tests and no failures across 57 files. `bun run check` passes for 16 concepts with 76 advisories. Native file selection could not be automated because of the browser extension's file permission; upload validation/storage and saved picture rendering/export were checked separately.

Matching owns choices, Undo receipts, and match-notice generations. Contacting owns account contact methods. Tagging owns favorite flags on placements, Describing owns public boundary labels, and Illustrating owns normalized uploaded pictures. These replace the earlier planned Featuring and Hiding concepts. Account deletion composes cleanup actions from the concepts that own the data. The current host serializes deletion against other requests within one process; a deployment with multiple processes needs distributed coordination. Three new concepts serve the moderators page: Granting (who holds a role), Approving (proposed changes waiting for a decision), and Reviewing (review runs and what each found).

**What remains before F7**

- User testing for F6, then fixes from that testing.
- A cap on how many favorites show, with a "show more" control.
- "Show more" for long tag lists.
- Letting a person choose the order of their tags.
- A character added from the Wikidata search is saved without its fandom.
- A merge or a retirement cannot be undone.
- Moderators can act only on tags, not on people or bios.
- A restart adds back a starter tag that a moderator renamed or removed.

**What changed from the plan**

- The tag list comes from Wikidata and is looked after by moderators, instead of a second hand-built anime and an LLM step with a teammate reviewing a file. See [Tag list](#tag-list).
- Reporting a card is not part of the beta.

## Earlier matching increments (Dec 2)

The first matching commit supplied private choices, mutual matches, and recommendations. Subsequent local increments added explanations and Pass undo ([matching notes](design/f5-matching-notes.md)), account contact methods ([contact notes](design/f5-contacts-notes.md)), integrated contact sections and seen markers ([new-match notes](design/f5-new-matches-notes.md)), and the caller's matching prerequisite ([availability notes](design/f5-matching-availability-notes.md)). Their saved results describe those earlier states. The current Notifications page and Undo behavior above supersede the earlier Match navigation count and Pass-only Undo.

## Progress at the alpha (Nov 23)

**Done**

- The back end of the alpha is complete. Nine concepts pass their tests: the seven in `concept-design.md` and the two reused for sign-in. The reactions are 27 endpoints, each tested the way a browser calls it. There are 440 tests in all.
- The Frieren tag list is loaded when the app starts: 38 tags, 40 other names, and the groups.
- The app works end to end and is deployed: sign-in, the bio editor with a live preview, saving several bios and "Save as new", a display name and a short description, sharing at a public link, Open to New Friends, and search by tag.
- Cards show the cover of the series and the portraits of its characters, as links to images at AniList.

**What remains after the alpha**

- A person adding their own pictures, and starring favorites (both are in the user journey).
- Series other than Frieren.
- Reporting a card. The description is free text and nothing filters it yet. Reporting is not part of the beta.
- The beta's features in the stages table: For You, Pass with undo, private interest with matching, PNG export with copy as text, and account deletion. Then user testing.

**What changed from the plan**

- The setup and concept stages (Nov 18 and Nov 20) slipped to Nov 22 and 23.
- Drafting is a sixth concept. It keeps a person's saved bios, which the F3 reactions needed and no concept provided.
- Describing is a seventh concept. It keeps a bio's display name and description, so the name a bio is saved under can stay private.
- Pictures come from the tag, not from the person: the series cover and character portraits are links to AniList. Uploading a picture was built and tested on a side branch and moves to the beta.
- Sign-in uses the Authenticating concept from the framework's example, with Sessioning from Concept Box. The framework handles requests, so there is no Requesting concept.

## Tag list

- **Alpha:** one anime, Frieren. We build the list by hand, with its synonyms and groups.
- **Beta:** 149 popular fandoms and 1,784 main characters from Wikidata, prefilled when the server starts. People can add a missing fandom or character from Wikidata in the editor. This replaced the planned second hand-built anime.
- **Looking after the list:** moderators fix tags at `/moderate`. An optional review with Claude proposes fixes, and nothing changes until a moderator accepts one. This replaced the planned AniList and LLM step with a teammate reviewing a file.

## Responsibilities 

Everyone designs, codes, tests, and reviews. Each concept has one owner.

| Person | Alpha | Beta |
|---|---|---|
| Eric | Drafting, Tagging, Synonymizing, Grouping, the Frieren tag list, search | For You, the second anime's tag list |
| Heyang | Templating, Describing, the bio editor with live preview | PNG export with copy as text |
| Katherine | Publishing, the public bio page, the search page | Hiding (Pass), Matching |
| Samantha | Sign-in, deployment, visual design | Featuring (stars and pictures), account deletion |

This responsibility table records the original plan. Sign-in reuses Authenticating from the framework's example and Sessioning from Concept Box; the framework handles requests. The implemented beta uses Illustrating with bounded images in MongoDB instead of a cloud-bucket FileUploading concept. Stars belong to Tagging, and Undo belongs to Matching.

## Risks

| Risk | What we do about it | Fallback |
|---|---|---|
| Saving several bios adds work to the alpha | Settled: saving several bios is built, with "Save as new". | Not needed. |
| The week before the beta has six features and Thanksgiving | One owner per feature, and the discovery work is due before the holiday. | Cut in order: pictures, then interest and matching, then Pass. |
| Too few testers share tags | Recruit from the fandoms in the tag list. A bio is useful alone as a link. | Team members run partner accounts to test search. |
| The tag list is poor: duplicates, or the same name in two series, such as "Stark" | Build it by hand and review each other's lists. Synonym links can be undone, and groups tell same-named tags apart. | Fewer tags, each checked by two people. |
| Wikidata or the Claude review does not work | The prefilled list is saved in the repository, and the review is optional. | Moderators fix tags by hand. |
