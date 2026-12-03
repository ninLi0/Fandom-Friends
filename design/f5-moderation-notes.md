# F5 moderators, prefilled fandoms, and tag search — December 2

These notes record the decisions behind the moderators page, the tag review
with Claude, prefilled fandoms, shared characters, and typo-tolerant tag
search. [DEVELOPING.md](../DEVELOPING.md#moderators-and-the-tag-review) has the
settings, and the [Moderation composition](compositions/Moderation.md) has the
reactions.

## Moderators

`MODERATORS` names the moderators, and every start applies it: a name added
gains the role, and a name removed loses it, so moderators are named in one
place. An account is its username, so a listed name with no account yet holds
the role as soon as someone registers it; register the moderators' accounts
first. Only moderators see the **Moderate tags** link, and every moderation
request confirms the role before anything is read or changed. Deleting a
moderator's account revokes the role.

Moderators act only on the tag list and on fandom requests. A merge or a
retirement cannot be undone, so the page asks before either. A tag with tags
under it is not retired, so no tag is left without its parent. A merge moves
each bio's star to the tag it joins, and its artwork and uploaded picture when
it can. Every start loads the starter list again: a starter link that a
moderator's change makes the concepts refuse is skipped and logged, and a
starter name a moderator removed or renamed is added back.

## The tag review with Claude

The review is optional. It needs `ANTHROPIC_API_KEY`; without it, the button
says review is not set up. It sends Claude only the tags' names, other names,
kinds, parents, sources, and qualifiers. The code that builds each batch has no
access to usernames, handles, bios, or notes. Claude only proposes: a finding
that names known tags, still changes something, and was not suggested before
becomes a pending suggestion, and nothing changes until a moderator accepts it.
A dismissed suggestion does not come back.

Accepting makes the change through the same actions as a change made by hand,
in one request. The page sends the change it shows, and the suggestion must
still propose exactly that. A move replaces every parent, so it is accepted
only while it still fits the tag list as it is now; a stale suggestion cannot
take away a second parent the tag gained since. A review reads the next 600
main tags in name order, 150 at a time, and keeps at most 25 suggestions; the
next review starts where it stopped. A review can take minutes, so it runs in a
flow of its own and the moderator's request does not wait for it. One review
runs at a time.

## Prefilled fandoms and shared characters

`scripts/prefill-fandoms.ts` looks up the titles in `scripts/prefill/titles.txt`
in Wikidata and writes `src/seed/prefilled-fandoms.json`: 149 fandoms and 1,784
characters, up to about 20 per fandom, main characters first by how many
Wikipedia articles each has. To change the list, a person reruns the script, reviews the
diff of the data file, and restarts. The server loads the file in the
background after it is ready, once per version of the file, and adds only what
is missing. Each entry goes through the same actions as `/fandoms/add` and
`/characters/add`, with the same Wikidata ids, so a prefilled tag is the tag a
later import of that entry reuses. A lock keeps two servers starting together
from loading it at once. An entry a concept refuses is logged and skipped; after
a database failure, the next start tries again.

A character that Wikidata links to several fandoms is one tag, listed under
each; 29 characters are shared this way. Only the same Wikidata item is joined,
so two characters with one name stay apart; the second is stored with its
fandom as a suffix, such as "Rem (Death Note)". Shared characters do not push a
fandom's own characters out of its list. The last section of the titles file,
`## Not listed under these fandoms`, keeps out a link that is wrong or only a
limited collaboration; the character stays under its other fandoms.

## Typo-tolerant tag search

Tag suggestions, which the editor and the search page share, now add close
matches. They only fill the places that exact, prefix, and contains matches
leave free, so nothing those find moves. Case, spacing, punctuation, and
Latin-style accents are ignored, so "Sketch swaps" and "sketch-swaps" are the
same. A Japanese voiced mark is kept, so it still tells two kana apart. A typo
is an added, missing, or changed letter, or two neighbors swapped. One or two
letters get no close matches and three allow no typo; longer text allows one or
two, depending on its length. The first letter must be right (or swapped with
the second), so a short word such as "land" does not find the "and" in another
name.

## Validation

Concept tests in `tests/concepts/` cover Granting, Approving, Reviewing, close
matches, fandom requests, and the moderation actions of Tagging, Synonymizing,
and Grouping. `tests/http/Moderation.http.test.ts` and
`tests/http/Suggestions.http.test.ts` call the moderation endpoints the way a
browser does. `tests/moderation/` checks the moderators list, the tag
calculations, and the Claude reviewer against a local stand-in, so no test
calls a real service. `tests/seed/` checks the prefill and a restart after
moderation. Full results are in [the test output](../tests/results-f5-submission.txt).
