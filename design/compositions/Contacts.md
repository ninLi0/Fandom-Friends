# Contact details

The [owner's settings](reaction:Contacts.View) resolve the session and return
[their contact details](former:Contacts.ContactDetails). [Saving](reaction:Contacts.Set)
uses that same session identity and replaces all methods together. Neither
endpoint accepts a target owner, handle, or bio. Contacting validates and stores
the details; it does not depend on Matching or Publishing.

```endpoints
Contacts.View at /contacts/view
Contacts.Set at /contacts/set
```

The Matching composition uses ContactDetails only inside its mutual Matches
former, after establishing mutual interest and a currently published bio.
Candidates, search results, and public cards do not include contact fields.
Turning discovery off preserves match access; hiding the public bio hides both
the matched card and its contact details. Releasing and reusing a handle cannot
transfer a match because choices belong to account identities.

My bios contains a separate account-level contact form beside sharing settings.
It supports at most five labeled HTTPS profile URLs and an optional Discord
username. Saving, removing, or clearing methods affects future reads by existing
matches. Changes are drafts until Save contact details; switching bios preserves
that draft, while leaving the page warns about unsaved changes. Contact details
are optional and are labeled as supplied by the person, not verified.

Matches show those methods as a list inside the original card's “You matched!”
footer, followed by a collapsible editable intro. URLs open a new tab without an
opener or referrer. An optional Discord username appears in the same list with a
small copy action and a manual-copy fallback. No platform is required or preferred.
An empty set explains that the person has not added contact details. The app does
not send messages or fetch the submitted URLs.
