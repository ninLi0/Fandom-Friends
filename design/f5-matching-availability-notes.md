# F5 matching prerequisite — December 2

Following the user's correction, new matching requires the caller's own displayed
bio to be Open to New Friends. The earlier implementation checked the target's
availability but only reminded the caller to open their own bio.

The Matching composition now checks both participants before recording Interested
or Pass. A closed caller receives `409 MATCHING_CLOSED` with instructions and no
choice is recorded. This also covers stale tabs, hidden bios, and accounts that
have not published. Publication remains a composition concern, preserving the
Matching concept's independence.

The browser replaces the candidate stream with “New matching is paused” and a
Go to My bios action. The sharing toggle explains that it enables discovery and
new matching. Reopening resumes the stream. As previously agreed, closing
discovery preserves existing matches, contact details, and new-match indicators.
Existing one-sided choices are retained; a new mutual match cannot be completed
while either participant is closed. Undo only withdraws a Pass and creates no
match, so its server behavior remains independent of this prerequisite.

## Validation and rubric alignment

The composition specification, generated artifacts, endpoint permission table,
and user journey were updated together, following the implementation rubric's
concept independence and specification agreement requirements. The prerequisite
panel and toggle explanation support the interaction rubric's clear prerequisites
and actionable feedback.

Three HTTP regression cases cover both Interested and Pass for unpublished,
closed, and hidden callers; closing after loading a card; successful reopening;
and continued access to existing matches, private contacts, and acknowledgement.
Fixtures use HTTP endpoints, and refused choices are checked for lack of writes.

Full suite: **500 tests pass, 2,833 assertions across 29 files**.
[Saved output](../tests/results-f5-matching-availability.txt).
`bun run check` and `bun run build` pass, with 49 diagnostic advisories and no errors.
Local browser checks confirm the paused panel, the My bios link, and restoration
of the candidate and choice controls after enabling the test profile. Existing
matched cards and contact methods remain visible while matching is paused.

This is locally validated; deployment and the F5 narrated recording remain pending.
