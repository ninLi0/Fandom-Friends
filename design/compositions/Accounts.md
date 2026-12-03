# Accounts

[Delete account](reaction:Accounts.Delete) authenticates a fresh username and
password rather than relying on a browser session. This allows cleanup to be
retried after its first step has revoked every session. The HTTP boundary requires
the application's Origin for this credential-authenticated write. The UI fills
the signed-in username read-only, asks for the current password, and requires an
explicit acknowledgement before permanent deletion.

```endpoints
Accounts.Delete at /account/delete
```

Authenticating first marks the account deleting, which refuses ordinary sign-in
but retains the password verifier only for deletion retries. The composition then
ends sessions, removes publication and matching state, revokes every role the
account holds (such as moderator), clears contact details, and obtains all owned
draft identities. Describing, Tagging, Templating, and
Illustrating clear only their data for those identities. Draft ownership remains
until those steps succeed, allowing a retry to find the same bios after a failure.
The composition finally removes drafts, ends sessions again, and finishes
deletion by erasing the password verifier. Only the reserved username and deleted
flag remain. Keeping the username reserved prevents another person inheriting
old references to this account.

Cleanup uses a fixed number of concept actions regardless of the number of bios
or tag placements. It preserves shared vocabulary, catalog pictures, templates,
and other people's bios. A moderator's accepted and dismissed suggestions keep
the account as the one who decided: they are the history of the shared tag
list, and the account's reserved name means the record can never point at
someone else. The MODERATORS setting is applied again on each start, so a
deleted moderator's name should also be removed from it. The response clears the browser session cookie. The
browser reloads the sign-in page to clear private in-memory state.

The account page is also reachable without a session for retrying an interrupted
deletion with the same credentials. A password check is always required; knowing
another username, having an unrelated session, or supplying a target owner does
not authorize deletion.

The host runs deletion through an exclusive request gate. Ordinary requests stay
concurrent, but deletion waits for earlier requests and their causal work to
finish, then prevents later requests entering until cleanup settles. This closes
the race where an already-authenticated edit could recreate data after deletion
in the current single-process server. A deployment with multiple server
processes must replace this in-process gate with distributed coordination.
