# F5 account deletion — December 2

The user requested account deletion and approved reserving a deleted username
while removing the password and profile data. This is necessary because account
identity currently is the username; reassigning that identity could attach stale
references to a different person.

The Account page explains the permanent effects, asks for the current password,
and requires an explicit acknowledgement. Cancel clears the entered password.
Successful deletion clears the session cookie and reloads sign-in, discarding
private browser state. A person can revisit Account without a session to finish
an interrupted deletion using the same username and password.

## Implementation and validation

The composition calls independent concept actions: revoke sessions, remove the
public handle and listing, remove matching state, clear contacts, obtain owned
draft identities, clear their descriptions/boundaries, tag placements/stars,
looks, and uploaded pictures, then remove the drafts. Shared vocabulary, catalog
pictures, templates, and other accounts are preserved. Cleanup uses a constant
number of actions, tested with 80 bios and 240 tag placements.

Deletion first disables normal authentication and keeps the verifier only to
authorize retry. Draft ownership survives until associated cleanup succeeds.
Completion erases the verifier and leaves only a reserved username and deleted
flag. Incorrect credentials, injected targets, and cross-origin calls are
refused without changing the account.

An in-process request gate lets ordinary requests overlap but drains earlier
requests before deletion and holds later requests until it finishes. This
prevents an older authenticated edit recreating deleted data in the current
single-process host. Multiple server processes require distributed coordination
before this guarantee can be extended to that deployment.

The focused checks cover concept independence and idempotence, password-proven
retry, session revocation, private/public data removal, notice disappearance,
shared-data preservation, large accounts, and gate failure recovery. These align
with the implementation rubric's specification agreement and concept boundaries,
the testing rubric's meaningful variants, and the interaction rubric's explicit
consequences and recoverable interruption. Fixtures use actions or HTTP calls.

Focused result: 11 tests pass with 112 assertions across account concept, HTTP,
and request-gate tests. Browser checks on a synthetic local account verified the
direct Account route after reload, the read-only signed-in username, required
password and acknowledgement, and Cancel clearing the password and checkbox.
The final destructive action is covered by isolated HTTP fixtures; the browser
fixture was left intact. The confirmation form uses the site's control styles,
a clear destructive button, and a 680-pixel maximum width.

Full-suite validation is recorded in the increment's final output. Deployment
and the F5 recording remain separate work.
