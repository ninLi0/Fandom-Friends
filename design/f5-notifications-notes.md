# F5 Notifications and the existing Undo control — December 2

## Decisions and scope

We added a dedicated Notifications page for returning to match notices,
including notices already read. We moved the unread count from Match to the
notification bell in the header, and a notice is acknowledged when it becomes visible.

Removing a match means using the existing Undo control on the last choice,
including Interested. We chose this over a standalone Unmatch with permanent
exclusion. There is one Undo control, available
until another successful choice or leaving Match. Undo restores the profile for
reconsideration. There is no separate Unmatch feature.

## Behavior and architecture

Notifications shows compact rows for available mutual matches, with Read/New
state and a View match link to that private card. Reading a notice does not remove
it. As before, a hidden public bio is unavailable; turning off discovery preserves
existing matches and their notices. A notice or card heading must stay fully
visible for one second in the foreground before acknowledgement.

Undoing Interested removes the caller's choice and any resulting mutual match,
private contact access, and notice for both people. The other person's choice is
preserved. The caller updates immediately; other open pages refresh on the next
15-second check or focus return. Undo remains possible if sharing changed after
the choice. Interested and Pass both use the same private receipt mechanism.

Matching owns choice receipts and notice identities. Each new choice has a unique
receipt. Each transition to mutual interest has a fresh notice identity. Stale
Undo requests and acknowledgements cannot change a later choice or newly formed
match. Repeated choices preserve the first choice and receipt. Legacy pairs get a
stable notice identity without inventing a match date. The retained old Pass-only
endpoint remains compatible, but the UI uses one general Undo action.

The page is a projection of current mutual matches rather than a separate archive
of copies, so withdrawing interest automatically removes the notice. The Matching
concept remains independent of accounts, publication, contacts, and browser state;
compositions perform authentication and current-publication checks. HTTP endpoints
never accept a caller-selected owner. Notification responses contain no contacts.

## Validation and rubric alignment

Specifications, generated contracts, endpoint permissions, and journey documents
were updated with the implementation. This follows the F5 implementation rubric's
concept independence and specification agreement requirements. Tests include
receipt ownership, repeated and concurrent choices, concurrent withdrawals,
one-sided and mutual interest, stale receipts/notices, sharing changes, contact
removal, and account cleanup. Fixtures use concept actions or HTTP endpoints.
Full results: [test output](../tests/results-f5-submission.txt).

Browser checks with synthetic accounts verified:

- Read notices persist through direct reloads of `/notifications`.
- View match scrolls to and focuses the correct matched card.
- Interested creates a notice; the existing Undo removes it and restores the
  candidate, with the unread count and arrival banner clearing too.
- Choosing Interested again creates a fresh New notice. Viewing it acknowledges
  only that participant and retains the row.
- When the other person withdraws Interested through the fixture API, the open
  Notifications page removes that row on its automatic refresh.

These checks support informative feedback, clear navigation, and recovery from
accidental choices. Code review also caught and fixed background-refresh/Undo and
stale-acknowledgement races, plus a banner that could retain a removed match's name.
Public URLs for Account and Notifications are covered by a host routing regression.
