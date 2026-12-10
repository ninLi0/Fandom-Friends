# Matching

The signed-in [Match screen](reaction:Matching.Screen) shows
[unreviewed cards](former:Matching.Candidates) one at a time,
ordered by overlap with the viewer’s currently published bio.
Candidates must be someone else with a displayed bio and Open to New Friends enabled.
The browser shows this stream only while the viewer also meets those prerequisites.
Otherwise it shows “New matching is paused” with a link to My bios, while existing
matches and contact details remain available. The server enforces the prerequisite
again on every choice, including choices submitted from a stale browser tab.

Each [exact canonical tag](view:Matching.ExactOverlap) earns three points, and
each [inferred shared series](view:Matching.SeriesOverlap) earns one point.
Series use the existing tag hierarchy and synonym rules. Each series counts
once and earns no bonus if its tag already matched exactly. The browser shows
the highest scores first. Equal scores, including zero, retain discovery order
(newest listing first, with a stable account tie-breaker). With no published
bio, all scores are zero.

```endpoints
Matching.Screen at /match/screen
Matching.Choose at /match/choose
Matching.UndoPass at /match/undo
Matching.UndoChoice at /match/undo-choice
Matching.CheckUpdates at /match/updates
Matching.MarkSeen at /match/seen
Connections.CardView at /connections/card
Connections.Send at /connections/send
Connections.Respond at /connections/respond
```

Opening a card from Find Friends shows its [connection status](reaction:Connections.CardView).
When the viewer has received a pending request from this person, their card includes
the same request identity as the notification so the viewer can respond directly.
A viewer with a displayed bio can [send a request](reaction:Connections.Send) to another
person whose current displayed card is open to new friends. The viewer's own listing
can be closed. The server checks both the handle and bio on submission.
Requests identify the sender by their current public handle and appear among the
recipient's [pending requests](former:Matching.IncomingRequests) in match updates while
the sender has a displayed bio. Only the recipient can [accept or decline](reaction:Connections.Respond)
the request. Acceptance creates a mutual match and enables the same contact sharing as
two Interested choices. A decline removes the notice. The original sender continues
to see their request as sent. A private swipe alone never sends a request.

```computations
connectionCardStatus(viewer: Matching.User, other: Matching.User, listed: Flag, displayed: Drafting.Draft | null, relationship: String) : String
  The status shown on a displayed card. Existing requests and matches retain their status when discovery closes. A new request requires another listed person and a displayed bio for the viewer.
```

[Interested and Pass](reaction:Matching.Choose) each record the viewer's first
choice and advance the screen. The reaction first checks that
[the viewer has a displayed bio open to new friends](view:Matching.CanChoose).
Otherwise it answers MATCHING_CLOSED without recording any choice. It then checks that
[the same card is still available](view:Matching.EligibleTarget) so sharing changes
or a reused handle cannot redirect a choice to a different card. The answer
confirms the write without exposing anyone else's choice.

[Undo the last choice](reaction:Matching.UndoChoice) authenticates the viewer and
withdraws only the choice identified by its private receipt. It works for Pass
and Interested, including after publication changes. Withdrawing Interested
removes the mutual match, private contact access, and notification for both
people. The browser offers one Undo control until the next successful choice or
leaving Match. Reconsidering creates a new receipt and, if mutual, a fresh notice;
old receipts or acknowledgements cannot affect the new lifecycle.

The retained [Undo Pass endpoint](reaction:Matching.UndoPass) authenticates the viewer and checks the
same handle and bio through EligibleTarget before withdrawing only that
viewer’s Pass. Interested cannot be undone through this action. The browser
offers Undo for the latest Pass until another successful choice or leaving
the Match page. The concept supports withdrawing a Pass independently of that
temporary interface affordance.

[Matches](former:Matching.Matches) shows the other person's current public
card when both accounts chose Interested. Turning discovery off keeps existing
matches visible. Hiding the public bio removes the card while preserving the
account pair's decisions; publishing again restores it.

Each mutual-match row also includes that account's current contact details,
separate from its public card, through the [Contacts composition](Contacts.md).
Candidates never include these details. Editing or clearing contact methods
affects subsequent reads, including existing matches. Turning discovery off
keeps this access; hiding the public bio hides the entire matched row.

[AvailableMatch](view:Matching.AvailableMatch) joins mutual choices with current
publication and handle state. [Updates](former:Matching.Updates) projects only
stable match identities, notice identities, handles, and the caller's seen flags. The authenticated
[update endpoint](reaction:Matching.CheckUpdates) supports app-wide indicators
without returning bios or contact methods. [MarkSeen](reaction:Matching.MarkSeen)
resolves the session and marks only the caller's side of the supplied match and current notice.
The Matching concept refuses unknown and non-mutual pairs. Reading either
endpoint never marks anything seen. Existing pairs without seen flags initially
appear new to each person, independently.

The browser explains overlap with tag and series names already present on the
candidate’s public card. If an older alias lacks a matching name, it shows the
overlap count rather than guessing. No overlap is labeled explicitly.

Across signed-in pages, the browser polls lightweight match updates every 15
seconds while visible and on focus/visibility return. The navigation shows an
unseen count on Notifications, and a newly arriving match produces an in-app notice with a link
to that page. Notifications lists compact, persistent rows for currently available
mutual matches, including already-read notices. View match opens the relevant
private matched card directly. Undoing interest removes the row on the next
refresh, while a fresh mutual decision gets a new notice identity. New cards appear above earlier matches. A card is acknowledged
only after its heading stays fully visible for one second while the document
has focus; hidden tabs and offscreen headings do not trigger acknowledgements.
Failed acknowledgements keep the marker for a later retry. A seen card remains
in the same group for that visit, preserving position and focus; on a later
visit it belongs to earlier matches. No other participant's seen state is exposed.

Each original bio card has an integrated “You matched!” footer. Contact methods
are a list, with a link for each supplied URL and a small copy action only for a
Discord username when present. No platform is required or preferred. An editable
intro is collapsed until requested, with an explicit copy action and a manual
fallback. The intro is a fixed template, is not sent by the app, and is never
stored on the server. Contact-only and seen-state updates preserve its text,
expanded state, and focus. Cards and drafts are keyed by account-based match
identity, not the changeable public handle.
