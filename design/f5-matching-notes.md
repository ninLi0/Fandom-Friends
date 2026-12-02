# F5 matching increment — December 2

This increment extends commit `0c22674` (basic matching system). It keeps the
existing account-pair storage and tag ranking. It is locally validated and has
not yet been deployed.

This records the first increment's checkpoint. The subsequent
[contact-details increment](f5-contacts-notes.md) completes the social-link work
and records the newer validation results.

## Decisions

- Keep the current score: three points per exact shared tag and one per inferred
  shared series, without counting the same series twice. Explain the overlap
  using names from the public card. Profiles with no overlap remain available
  after stronger recommendations.
- Keep Interested and Pass as explicit buttons. Interest stays private until
  mutual. Pass advances the stream, and the current page offers Undo for the
  latest Pass until the next successful choice or navigation away.
- Matching owns withdrawal of a Pass. The reaction resolves the signed-in user
  and checks the original handle and bio. The concept changes only that user's
  false choice, so undo cannot erase an Interested choice or the other user's
  decision. A changed or unavailable card produces an informative refusal.
- Turning off Open to New Friends stops discovery but preserves existing
  matches. Hiding a public bio hides that card from matches too. Choices remain
  stored, so publishing a bio again restores access to the public card.
- Poll while the Match page is visible, every 15 seconds and on window focus.
  A newly observed match gets an inline notice. Updates preserve the current
  candidate and the text and focus in unchanged match intros.
- Use a fixed, editable intro and an explicit Copy intro action. The app does
  not send it or store it on the server. Clipboard failure selects the text for
  manual copying. Social links will be visible only after mutual interest in
  the next increment.

## Validation

The [implementation rubric](https://61040.github.io/fa26/rubrics/implementing-concepts/)
requires agreement between the specification, API, and implementation. Matching's
specification, reactions, generated contracts, and developer API table were
updated together. `bun run check` and `bun run build` pass. The diagnostic check
reports 44 advisories, compared with 43 before this increment; it reports no
errors. The additional advisory is `MISSING_ENDPOINT_FALLBACK` for UndoPass;
the HTTP tests exercise its available and unavailable target branches, the
missing-session path, and the concept refusal path.

Following the [testing rubric](https://61040.github.io/fa26/rubrics/testing-validating/),
concept tests exercise private interest, persistence, repeat choices, Pass undo
on either side of a pair, self-match refusal, and simultaneous mutual choices.
HTTP tests cover authentication, refusal to undo another person's choice,
preserving matches when discovery closes, hiding and restoring a public card,
and refusing a stale bio or reused handle. Setup uses concept actions or HTTP
requests. The full suite passes: 484 tests, 2,493 assertions across 26 files.
[Saved output](../tests/results-f5.txt).

Browser checks used a separate local database with three profiles created
through the HTTP API. Verified recommendation order and explanation, Pass,
restoring the same profile with Undo, one-sided interest, an automatic mutual
match notice without refreshing, editing and copying an intro, preserving the
draft and focused field when a second match arrives, and retaining a match
after the other person turns off discovery. The handoff was also inspected at
390 × 844 pixels.

The [interaction](https://61040.github.io/fa26/rubrics/interaction-design/) and
[visual-design](https://61040.github.io/fa26/rubrics/visual-design/) checks focus
on visible outcomes, an undo path, explanatory empty states, keyboard focus,
readable controls, and styling consistent with the rest of the app. These
checks are local evidence; they do not establish that the deployed app passes.

## Follow-up work

Optional social links, including editing/removing them and server-side checks
that keep them out of public cards and unmatched responses, are now implemented
in the [contact-details increment](f5-contacts-notes.md). The later
[new-match increment](f5-new-matches-notes.md) implements persistent indicators
so matches made while someone is away are noticed when they return. Intro
drafts and Undo currently last only on the open page.

Before submitting [F5](https://61040.github.io/fa26/assignments/f5/), review the
other planned beta features, deploy the selected commit, test the full journey
on that deployment, and link the narrated recording and exact commit in the
submission. This increment does not claim those steps are finished.
