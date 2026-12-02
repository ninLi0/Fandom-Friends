# F5 new matches and card refinement — December 2

This follows the [matching](f5-matching-notes.md) and
[contact-details](f5-contacts-notes.md) increments. Changes are locally validated;
deployment and the F5 narrated recording remain separate work.

## Reviewed decisions

The user approved keeping the original bio card and integrating an explicit
“You matched!” section inside it. All supplied profile URLs appear in a simple
list; an optional Discord username has a small copy action in that same list.
No social platform is required or preferred. An editable intro stays collapsed
until requested. Card colors, font, layout, pictures, and credits are retained.
The footer appears only in the private mutual-match view.

The user also selected a persistent count on Match with a New matches group,
and automatic acknowledgement when a card becomes visible. Implementation
decisions communicated during the work:

- A heading must stay fully visible for one second while the page has focus.
  Offscreen cards and background tabs stay unseen.
- Cards keep their position for the current visit. Once all are seen, that
  group is labeled New this visit; on a later visit they are earlier matches.
- Match identities follow accounts rather than handles. Renaming a handle or
  switching a bio does not create a fresh notice or redirect an acknowledgement.
- Existing pairs without seen flags initially appear new once to each person.

## Specification and implementation

Matching owns an independent seen flag for each participant in a mutual pair.
`markSeen` is idempotent and refuses non-mutual pairs. Read queries never mark
anything seen. This extends the matching lifecycle without making the concept
depend on sessions, publication, contact details, or browser visibility.

Reactions authenticate both `/match/updates` and `/match/seen`. Updates filter
through current publication state and return only match identity, handle, and
the caller's seen flag. They contain no bio, contact methods, or other person's
seen state. An acknowledgement can change only the caller's side of a mutual
match. Closing discovery keeps matches; hiding a public bio removes its card
and notice from the current view.

The browser polls small updates across signed-in pages every 15 seconds while
visible and on focus/visibility return. The count links directly to New matches.
Arrivals show an in-app notice with See new matches and Dismiss. Polling and
acknowledgements ignore responses from an earlier signed-in account generation.
Writes wait for older reads to settle, and a failed acknowledgement retains the
marker for a later retry. Contact and seen changes do not replace an unchanged
card's intro, so its draft, expanded state, and keyboard focus are preserved.

## Validation and rubrics

Following the [implementation rubric](https://61040.github.io/fa26/rubrics/implementing-concepts/),
the Matching specification, reactions, generated wire contracts, API table, and
design/journey documents were updated together. `bun run check` and
`bun run build` pass. The diagnostic check has 49 advisories and no errors
(the preceding contact increment had 46); the endpoint fallback advisories
include the two new authenticated endpoints, whose success and refusal paths
are exercised through HTTP tests.

Following the [testing rubric](https://61040.github.io/fa26/rubrics/testing-validating/),
new concept tests cover persistent, independent participant state, repeated and
concurrent acknowledgements, and refusal for unknown, one-sided, passed, or
unrelated pairs. HTTP tests cover authentication, caller injection, malformed
input, read-without-acknowledgement, independent pairs, fresh runtime/sign-in,
closing discovery, hidden bios, and recycled handles. Fixtures use concept
actions or HTTP endpoints.

Focused checks: **82 tests, 618 assertions**. Full suite: **497 tests, 2,798
assertions across 29 files**. [Saved output](../tests/results-f5-new-matches.txt).

Browser checks used fake accounts in the separate local preview database:

- A count remained on Find friends and survived a reload there; following it
  reached New matches and viewing the heading cleared the count.
- New mutual matches produced an in-app notice while Find friends was open.
- At 390 × 844, one visible match became seen while another below the screen
  remained unseen, confirmed through the API. A later visit grouped seen cards
  under Earlier matches and kept only the unseen card in New matches.
- An incoming third match preserved the focused, edited intro and its expanded
  state. Copy intro produced the expected clipboard text.
- A card with multiple profile URLs and no Discord rendered all URLs in the
  integrated list, without horizontal overflow. The original theme and art
  remained visible. The temporary viewport override was reset after testing.

These checks support the [interaction](https://61040.github.io/fa26/rubrics/interaction-design/)
and [visual-design](https://61040.github.io/fa26/rubrics/visual-design/) requirements:
visible arrival/seen feedback, persistent access to new matches, explicit actions,
optional assistance, and stable focus/layout while background updates arrive.

## Remaining work

This provides in-app indicators; messages continue in the chosen external app.
Intro drafts and Pass undo last only on the open page. Before submitting
[F5](https://61040.github.io/fa26/assignments/f5/), review the other planned beta
features, deploy the selected commit, verify the full journey on that deployment,
and link the narrated recording and exact commit.
