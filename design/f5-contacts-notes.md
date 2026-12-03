# F5 contact details — December 2

## Decisions

We selected these options before implementation:

- One set of contact details per account, shared across saved bios.
- Up to five labeled profile URLs and an optional Discord username.
- Contact details are optional. A match with none gets an explanatory empty state.
- Another person can see contact details only after mutual interest.

Implementation decisions:

- Put Contact details beside sharing settings in My bios, with its own Save and
  Discard actions. Switching or saving bios preserves the contact draft.
- Accept absolute HTTPS URLs without embedded credentials. Display the actual
  hostname beside the chosen label, mark methods as user-provided and unverified,
  and open links without an opener or referrer. No submitted URL is fetched by
  the app. Discord offers an explicit copy action and a manual-copy fallback.
- Editing or clearing methods changes what existing matches receive on their
  next read. Match-page polling updates contacts without replacing a focused
  intro draft. Closing discovery preserves access; hiding the public bio hides
  the matched card and its contact details.

## Architecture and privacy

[Contacting](concepts/Contacting.md) owns validation and storage for an external
Owner. Its implementation imports no other concept. Labels, URLs, and usernames
are validated before one replacement write; a refused update leaves all previous
methods intact. Empty details clear the stored record.

[Contacts reactions](compositions/Contacts.md) resolve the session to an account
for both reading and saving settings. Neither endpoint accepts a target owner,
handle, or bio. The [Matching composition](compositions/Matching.md) uses the
contact former only after establishing mutual interest and a published bio.
Contacts remain outside the public Card former, so public cards, search results,
recommendation candidates, and saved-bio responses contain no contact fields.
Matches remain bound to account identities when handles or bios change.

Following the [implementation rubric](https://61040.github.io/fa26/rubrics/implementing-concepts/),
the concept specification, reactions, wire contracts, API table, and design
documents were updated together. `bun run generate`, `bun run check`, and
`bun run build` pass. The contact endpoints' fallback advisories are covered
by authentication and refusal checks rather than treated as proof of success.

## Validation

Following the [testing rubric](https://61040.github.io/fa26/rubrics/testing-validating/),
tests exercise behavior through concept actions and HTTP requests rather than
writing fixture records directly into the database. The new checks cover:

- Persistence, owner and instance independence, replacement, clearing, field
  limits, normalization, and invalid updates leaving all previous fields intact.
- Anonymous and signed-out requests, attempts to choose another owner, malformed
  payloads, unsafe schemes, and URLs with embedded credentials.
- Identical public-card, search, candidate, and saved-bio output before and after
  contacts are saved; one-sided interest reveals nothing.
- Mutual-match access, edits/removals, switching and deleting bios, closing
  discovery, hiding a public bio, and reuse of a released handle by another account.

Full results: [test output](../tests/results-f5-submission.txt).

Browser checks used a separate database and fake accounts created
through HTTP requests. Verified saving a URL and Discord username; a descriptive
HTTP-URL refusal that preserves fields; draft preservation while saving a new
bio; public-card omission; and matched access while discovery is off. Copying
Discord produced the expected clipboard text. Clearing and restoring contact
methods updated the other person's open Match page while preserving their typed
intro and keyboard focus. The matched handoff was inspected at 390 × 844 pixels.
An unsaved-navigation confirmation appeared; its cancellation path was not
verified in the browser.

The [interaction](https://61040.github.io/fa26/rubrics/interaction-design/) and
[visual-design](https://61040.github.io/fa26/rubrics/visual-design/) checks focus on
explicit saving, optional fields, informative errors and empty states, draft
preservation, copy feedback, readable mobile controls, and existing app styles.
