# F5 Quick peek navigation — December 2

The user chose **Quick peek** after comparing a dropdown, full inbox link, and
side drawer. The top-right bell replaces the Notifications text tab. It shows
the unread count and opens up to three notices; **View all notifications** opens
the existing page. The adjacent initial avatar opens **Account settings** and
**Sign out**. Deletion retains its password/acknowledgement confirmation inside
Account settings. A small sign-in link preserves the interrupted-deletion retry
route when no account menu is available.

The preview prioritizes unread notices on opening. Reading a row never swaps it
out from under the pointer; close/reopen reselects the three notices. No dates
are invented because the current notice metadata has no match timestamp. Both
notification surfaces share rendering and one continuous second of fully visible,
focused foreground exposure before acknowledgement. Closing the preview or
leaving the window cancels pending visibility timers. The badge updates from
persisted participant-specific read state. Read notices remain available; Undo
removes the live match notice, including from an already-open preview.

Opening the bell does not navigate or clear Undo. Selecting a match while already
on Match changes the fragment and focuses the card without rebuilding the page;
Back/Forward between those fragments also preserves the candidate, Undo, and
intro drafts. A missing newly arrived card is fetched before reporting it
unavailable. Leaving Match still disposes its temporary Undo state. Settings,
full-page notices, and sign-out retain existing unsaved-work guards.

Disclosure buttons have accessible labels and expanded state. Native links retain
modified-click behavior. Escape restores focus to the trigger, outside clicks
and focus moving outside close the disclosure, and both menus cannot be open at
once. Narrow screens wrap the primary navigation and keep the menu within the
viewport. Private cached notices are cleared when the session is unauthorized;
old acknowledgements cannot restore them.

## Validation

- Concept/specification/type checks and browser build pass; 13 concepts, 55
  advisories, no errors. No concept contracts or endpoint shapes changed.
- Focused match-notice, account, and host-route tests: **9 tests, 248 assertions**.
- Isolated cache checks cover unauthorized reads/acknowledgements, stale queued
  acknowledgement suppression, session recovery, and temporary network errors.
- Browser fixtures verify a closed preview retains four unread notices; opening
  marks only the three visible rows, leaving the fourth unread; a brief opening
  followed by close leaves it unread. The open list stays stable on read changes.
- Live withdrawal through the existing Undo endpoint removes a notice from an
  open preview on refresh. Account-settings navigation and sign-out work, with
  private header controls gone after sign-out.
- Existing Undo survives opening the bell, selecting a matched card, and browser
  Back/Forward on Match. Undo still restores the original candidate.
- Escape, responsive layout, and long handles were checked in the browser.

The unsaved-editor navigation check reached its confirmation dialog. Browser
control stalled when dismissing that native dialog; verification continued in a
fresh preview tab. The existing guard remains in place; this does not claim a
complete automated cancellation check. Deployment and the F5 narrated recording
remain separate work.

The teammate's four new remote commits were fetched and reviewed separately.
They have not been merged into this increment; see
[f5-teammate-integration-notes.md](f5-teammate-integration-notes.md) for conflicts
with favorites, the card redesign, images, matching, and export.
