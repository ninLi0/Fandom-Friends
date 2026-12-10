# Fandom Friends

6.1040 Fall 2026 team project.

Fandom Friends helps people introduce themselves with a bio card and find fans who share their interests. In **Find friends**, open someone’s card and send a connection request. They’ll see your handle in **Notifications** and can accept or decline. Accepting adds each person to the other’s matches and shares their saved contact details. The **Match** page also lets people choose Interested privately.

## User testing (F6)

- [Task list and session plan](user-testing/task-list.md)
- [Study 1 report](user-testing/study-1.md) and [Study 2 report](user-testing/study-2.md)
- [Summary of lessons](user-testing/lessons.md)


## The beta (F5)

- **Updated designs:** [Concept design](concept-design.md), [Design summary](design-summary.md) and [User journey](user-journey.md), updated for the beta.
- **Updated development plan:** [Development plan](development-plan.md), with progress since the alpha, what remains before F7, and how the plan changed.
- **Concept tests:** run `bun run test` after the setup under [Run it](#run-it). [Latest output](tests/results-f5-submission.txt): 729 pass, 0 fail across 57 files.
- **Deployed app:** https://fandom-friends.mit-sdg.dev
- **Screen recording:** https://youtu.be/ouHqA7RGzqY, narrated.

## F5 beta implementation (Dec 2)

- **Matching and notifications.** Recommendations explain shared tags and fandoms. Both people must have a displayed bio open to new friends before making new choices. One Undo control handles the latest Pass or Interested until the next choice or leaving Match. Undoing Interested removes any mutual match, its notifications, and access to contact details; the card can be reviewed again if still available.
- **A Notifications page.** Its unread count persists across visits. Notices become read after one second of foreground visibility and remain available to revisit until the match ends. The foil bio card keeps its integrated “You matched!” section, all supplied socials, and an optional intro to copy.
- **Private contact details.** Each account can save up to five labeled HTTPS profile URLs and an optional Discord username. Only the owner and current mutual matches can read these methods.
- **Starred tags and Do Not Interact.** Stars emphasize favorites. Fandom and character artwork appears by default; starring fandoms, characters, or pairings narrows the artwork window to those favorites. All selected tags remain visible as text. Stars do not change recommendation scores. An optional, separate public boundary list accepts ten short labels; it does not filter recommendations or block people.
- **Pictures and export.** A bio can hold up to five uploaded pictures attached to starred tags. Each starred tag has an Image button for uploading a picture; an imported fandom or character can instead take art from AniList or Wikimedia Commons. Download PNG and Copy as text export the current preview, including unsaved edits. If linked artwork cannot be embedded, an explicit PNG fallback omits linked pictures while retaining uploaded art and credits.
- **Account deletion.** The Account page removes saved bios, pictures, contact methods, matches, and sessions after fresh password confirmation. The username remains reserved to prevent identity reuse.
- **English and 简体中文.** Use the language selector in the header to switch the interface and tag names. You can search in either language. Both names select the same tag, and tags without a Chinese label display their existing name.
- **Prefilled fandoms.** 149 popular fandoms and 1,784 main characters from Wikidata load in the background when the server starts. A character in several fandoms is one tag, listed under each.
- **Typo-tolerant tag search.** The tag search still finds a tag when the typed name has a small typo.
- **Moderators.** At `/moderate`, a moderator can rename a tag, add or remove its other names, change what it lies under, merge, retire, and see fandom requests. An optional review with Claude reads only the tag list (names, other names, kinds, parents, sources, and qualifiers) and proposes fixes. Nothing changes until a moderator accepts a suggestion.
- **Six card layouts.** Con badge, Snapshot, and Ticket stub join the first three layouts. Pages are shorter on a phone.

Closing discovery preserves existing matches. Hiding a public bio removes its matched card and notice from the current view. Read [notification and Undo decisions](design/f5-notifications-notes.md), [contact decisions](design/f5-contacts-notes.md), [tag preferences](design/f5-tag-preferences-notes.md), [pictures and export](design/f5-pictures-export-notes.md), [account deletion](design/f5-account-deletion-notes.md), and [moderation and prefilled fandoms](design/f5-moderation-notes.md) for implementation and validation details.

Run `bun run check`, `bun run test`, and `bun run build` after setup. [Latest test output](tests/results-f5-submission.txt): **729 tests pass and 0 fail across 57 files**. `bun run check` passes for 16 concepts with 76 advisories.

## The alpha (F4)

- **Updated designs:** [Concept design](concept-design.md), [Design summary](design-summary.md) and [User journey](user-journey.md), updated from F3.
- **Updated development plan:** [Development plan](development-plan.md), with progress at the alpha and what remains.
- **Deployed app:** https://fandom-friends.mit-sdg.dev
- **Screen recording:** https://youtu.be/t7EpGaloGN4, narrated.

## Run it

You need [Bun](https://bun.sh) 1.4.2, and Docker with Docker Compose to run MongoDB.

```bash
bun install
bun run db:up
bun run dev
```

Open http://localhost:3000. `bun run test` runs the tests. [DEVELOPING.md](DEVELOPING.md) has the details.

`MODERATORS` and `ANTHROPIC_API_KEY` are optional; see [moderators and the tag review](DEVELOPING.md#moderators-and-the-tag-review).

## Project documents

- [F2: Problem framing and ethical analysis](problem-framing.md)
- [F3: Problem framing](problem-framing-f3.md)
- [F3–F5: User journey](user-journey.md), with the beta journey
- [F3–F5: Concept design](concept-design.md), with current beta behavior and historical alpha notes. The exact specifications are in [design/concepts](design/concepts) and the reactions in [design/compositions](design/compositions).
- [F3–F5: Development plan](development-plan.md), with beta progress
- [F3: Visual design study](fandom-friends-design-study.pptx)
- [F3–F5: Design summary](design-summary.md), with current beta behavior
- [Team](team.md): Eric Ni, Samantha Shih, Heyang Ni, Katherine Liu
