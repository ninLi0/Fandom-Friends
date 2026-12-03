# Fandom Friends: Design Summary

## Creating a bio

Tagging and Grouping let fans choose specific fandoms, characters, pairings, and activities for their introductions. Templating arranges these into a card, so someone can make a readable bio without laying out the page by hand.

Tagging records the bio's interests, while Templating records its layout, font, and palette choices. The preview brings these together so the owner can check the introduction before publishing it.

Drafting keeps a person's saved bios, so they can have several and work on one before sharing it. Describing keeps each bio's display name and short note, so the name it is saved under can stay private.

In the beta, a star marks a tag as a current favorite on that bio. The foil card shows fandom and character artwork by default; starring fandoms, characters, or pairings narrows the artwork to those favorites. All selected tags remain readable. Stars move first within each category and permit an optional personal picture; recommendation scores stay the same. A separate optional **Do Not Interact** list states public boundaries; the editor explains that these labels do not block accounts or filter recommendations. Both follow the bio's explicit Save workflow.

An owner can attach one personal picture to a starred tag, up to five per bio. Illustrating validates and normalizes the images, and ownership/publication checks determine where they appear. Unstarring or removing the tag removes its picture on Save. Download PNG and Copy as text export the current preview, including unsaved edits, without saving or publishing. If linked artwork cannot be embedded, the app offers an explicit PNG fallback that retains uploaded art while omitting linked pictures. [Tag preferences](design/f5-tag-preferences-notes.md) and [picture/export validation](design/f5-pictures-export-notes.md).

## Publishing and discovery

Publishing gives a person one public bio at a stable address. They can share that link without appearing in search. Turning on "Open to New Friends" also lists the bio, letting other fans find it through its tags.

Search includes only bios that contain all selected tags. Synonymizing recognizes alternate names, while Grouping lets a broader search include more specific interests. Someone searching for Frieren and sketch swaps can therefore find people who share both the fandom and the activity. Search filters are separate from the searcher's own bio, so exploring an interest does not add it to their introduction.

## Looking after the tag list (F5)

149 popular fandoms and 1,784 main characters from Wikidata are prefilled when the server starts. A character in several fandoms is one tag, listed under each. The tag search still finds a tag when the typed name has a small typo. Moderators, named by the server's `MODERATORS` setting, fix the shared list at `/moderate`: they rename, add or remove other names, change what a tag lies under, merge, retire, and read fandom requests. An optional review with Claude reads only the tag list, never anything about people, and proposes fixes. Nothing changes until a moderator accepts a suggestion. [Moderation notes](design/f5-moderation-notes.md).

## Mutual matching and Notifications (F5)

The Match page uses the person's displayed bio to recommend other people who are Open to New Friends. Shared tags count most; inferred shared fandoms also contribute. Each recommendation explains its overlap. Both participants must have a displayed bio open to new friends to make a new choice. Interested and Pass advance the stream, with one Undo control for the most recent choice until the next successful choice or leaving the page.

Matching keeps each choice private until both people choose Interested. The top-right bell shows the unread count and opens a compact preview of up to three matches, prioritizing unread notices when opened. **View all notifications** opens the full page, which keeps read notices available to revisit. Opening the preview does not leave Match or clear Undo. A notification row or matched-card heading becomes seen after one continuous second of foreground visibility, independently for each person. Undoing Interested withdraws that choice, removes the mutual match and both notices, and removes access to its private contact methods. The undone card can be reviewed again if still available. A later mutual match has a fresh notice identity, so an old acknowledgement cannot mark it read.

Turning off discovery keeps existing matches; hiding the public bio hides its card, contact details, and notice from the current view. People can optionally save up to five labeled HTTPS profile URLs and a Discord username in My bios. These belong to the account and are returned only to their owner and current mutual matches; public cards, search, and candidates contain no contact fields. A distinct “You matched!” section inside the foil card invites someone to reach out through a list of all supplied socials. The editable intro stays collapsed until requested, and an empty state explains when no contacts were added. Copying does not send a message. [Current notification/Undo decisions](design/f5-notifications-notes.md) and [contact decisions](design/f5-contacts-notes.md).

The beta features have been reconciled with the teammate's latest foil card and page styling. [Integration notes](design/f5-teammate-integration-notes.md) record the decisions, including compatibility with earlier saved stars. [Latest test output](tests/results-f5-submission.txt) records 729 passing tests and no failures across 57 files. `bun run check` passes for 16 concepts with 76 advisories. Native file-picker automation remains blocked by the browser extension's file permission; server upload validation and saved rendering/export were checked separately.

## Ethical considerations

These responses follow the six concerns in the [F3 ethical analysis](problem-framing-f3.md#ethical-analysis), in the same order.

### 1. Privacy and self-expression

Users choose what to include and preview their card before publishing. Only the chosen bio becomes public. The editor should identify when someone is editing the public card and explain that saving changes affects what readers see. Publishing an introduction does not, by itself, mean that direct messages are welcome.

### 2. People whose accounts are linked without permission

Contact details appear only after mutual interest and are labeled as user-provided and unverified. Links display their destination hostname beside the person's chosen label. Someone whose account has been linked without permission should be able to report impersonation without creating a Fandom Friends account. The team should review reports before removing cards, so false reports cannot automatically take down someone's introduction. Responsibility for reviewing reports and the process for removing a card still need to be assigned. Reporting is not part of the beta.

### 3. Readability and accessibility

Published cards use real text that screen readers and translation tools can access. Templates should provide readable defaults, and the available fonts and palettes need to be checked for contrast and readability. We also need to check keyboard access and reading order. The beta includes PNG export alongside Copy as text; the hosted card remains semantic HTML, so image export is optional.

### 4. Choosing to stop sharing

Users can unpublish their hosted card, clear contact methods, or delete their account. The avatar menu opens **Account settings**, which explains the permanent consequences, requires the current password and an acknowledgement, and removes bios, uploaded pictures, contact methods, matches/notices, and sessions. The username stays reserved to prevent identity reuse. Copies already shared outside the app may remain. An interrupted deletion can be retried; the current host coordinates deletion with other requests in one process, and a multi-process deployment needs distributed coordination. [Account deletion details](design/f5-account-deletion-notes.md).

### 5. Expressing niche interests

The team's tag collection may leave out interests that matter to some fans. The proposed response is to let people suggest missing tags and describe unlisted interests in an optional personal note. In the alpha, that note is "A little about you" on each bio. Alternative names come from the team's starter list and from Wikidata, and moderators can correct them. The optional review with Claude can propose a change, but only a moderator's acceptance applies it.

### 6. Adults and vulnerable users

The initial application is intended for adults aged 18 and older. Accounts and interaction flows for minors are outside the current scope, but this restriction does not prevent minors from opening public links. We still need to decide how the age policy is communicated and enforced. Exact ages, locations, and other sensitive details should not be required, and users should be told that anyone with a published card's address can read it.

## Open design decisions

### Search order

The most recently listed person appears first. Older listings fall to the bottom, while someone can move back to the top by unlisting and listing again. We need to assess whether this is fair before keeping it as the default order.

### Changes to published bios

Changes stay in the local preview until Save bio, and the editor identifies when saving will update the public card. User testing should assess whether this warning and preview make the consequence clear enough.

### Alpha scope

This section preserves the F4 scope decision as a historical record; current beta behavior is described above.

- **Owners.** Each bio records its owner when it is created, and only the owner can edit, display, or delete it.
- **Display names and notes.** A bio has a display name and a short note, "A little about you", of up to 280 characters. The name a bio is saved under stays private. The editor asks people to skip sensitive details such as their exact age or location. Nothing filters the note yet; reporting a card is later work. Contact links are not part of the alpha.
- **Several bios.** A person can save several named bios, copy one with "Save as new", and display one at a time.
- **Stars and pictures.** Starred tags and a person's own pictures are later work, planned for the beta. Cards do show pictures already: the cover of a series and the portraits of its characters, as links to images at AniList.
