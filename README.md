# Fandom Friends

6.1040 Fall 2026 team project.

Fandom Friends helps people in online fandoms introduce themselves with a bio card built from tags and find fans who share their specific interests. The Match page recommends profiles and reveals a match only when both people choose Interested.

## F5 beta implementation (Dec 2)

The local feature checkpoint `8adeebc` is reconciled with teammate main `0508b98`: the latest foil card and page styling now include the beta features below. See [integration decisions](design/f5-teammate-integration-notes.md). Automated checks pass; browser QA of the combined version is incomplete.

- **Matching and notifications.** Recommendations explain shared tags and fandoms. Both people must have a displayed bio open to new friends before making new choices. One Undo control handles the latest Pass or Interested until the next choice or leaving Match. Undoing Interested removes any mutual match, its notifications, and access to contact details; the card can be reviewed again if still available.
- **A Notifications page.** Its unread count persists across visits. Notices become read after one second of foreground visibility and remain available to revisit until the match ends. The foil bio card keeps its integrated “You matched!” section, all supplied socials, and an optional intro to copy.
- **Private contact details.** Each account can save up to five labeled HTTPS profile URLs and an optional Discord username. Only the owner and current mutual matches can read these methods.
- **Starred tags and Do Not Interact.** Stars emphasize favorites. Fandom and character artwork appears by default; starring fandoms, characters, or pairings narrows the artwork window to those favorites. All selected tags remain visible as text. Stars do not change recommendation scores. An optional, separate public boundary list accepts ten short labels; it does not filter recommendations or block people.
- **Pictures and export.** A bio can hold up to five uploaded pictures attached to starred tags. Download PNG and Copy as text export the current preview, including unsaved edits. If linked artwork cannot be embedded, an explicit PNG fallback omits linked pictures while retaining uploaded art and credits.
- **Account deletion.** The Account page removes saved bios, pictures, contact methods, matches, and sessions after fresh password confirmation. The username remains reserved to prevent identity reuse.

Closing discovery preserves existing matches. Hiding a public bio removes its matched card and notice from the current view. Read [notification and Undo decisions](design/f5-notifications-notes.md), [contact decisions](design/f5-contacts-notes.md), [tag preferences](design/f5-tag-preferences-notes.md), [pictures and export](design/f5-pictures-export-notes.md), and [account deletion](design/f5-account-deletion-notes.md) for implementation and validation details. Earlier dated increment notes remain historical records.

Run `bun run check`, `bun run test`, and `bun run build` after setup. [Latest integration test output](tests/results-f5-integration.txt): **561 tests pass, 0 fail, 3,444 assertions across 38 files**. Generation, concept/type checks, and the browser build pass for 13 concepts; the diagnostic check reports 57 advisories and no errors. Earlier browser checks covered saved picture rendering and export; visual verification of the combined design is incomplete. Automated native file selection remains blocked by the browser extension's file permission. The beta still needs deployment verification and its narrated F5 recording before submission.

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

## Project documents

- [F2: Problem framing and ethical analysis](problem-framing.md)
- [F3: Problem framing](problem-framing-f3.md)
- [F3: User journey](user-journey.md)
- [F3–F5: Concept design](concept-design.md), with current beta behavior and historical alpha notes. The exact specifications are in [design/concepts](design/concepts) and the reactions in [design/compositions](design/compositions).
- [F3–F5: Development plan](development-plan.md), with local beta progress
- [F3: Visual design study](fandom-friends-design-study.pptx)
- [F3–F5: Design summary](design-summary.md), with current beta behavior
- [Team](team.md): Eric Ni, Samantha Shih, Heyang Ni, Katherine Liu
