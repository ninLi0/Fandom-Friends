# Pairings

The editor [suggests a pairing](reaction:Pairings.Tags.Suggest) when the query
names two different characters from the tag list. Search accepts either order and
looks up the possible character names or aliases on either side of a separator.
Both curated and imported character tags can be found. Suggestions leave the
database alone.

[Picking a pairing](reaction:Pairings.Tags.Add) looks up
[its characters](view:Pairings.Tags.PairingParents) and checks that each has
[a fandom](view:Pairings.Tags.HasCharacterFandom). It reuses
[an existing tag](view:Pairings.Tags.StoredPairing), including an older
generated tag. For a new pairing, the two character placements are set
before the tag becomes available. Its identity comes from the characters so
simultaneous selections create one shared tag. The editor adds the returned
tag to its draft. Discovery can use the tag and its ancestors after the bio
is saved and listed. An [unknown pairing](reaction:Pairings.Tags.UnknownPairing)
is refused.

```endpoints
Pairings.Tags.Suggest at /pairings/suggest
Pairings.Tags.Add at /pairings/add
Pairings.Tags.UnknownPairing at /pairings/add
```

```computations
pairingLookupNames(text?: String, characters?: CharacterNames) : PairingLookup
  The names to look up in the stored character tags, from either a search query or two selected character names. Finds the curated canonical names they can stand for as well.

pairingChoices(text: String, matches: CharacterMatches) : PairingChoices
  The canonical names and characters of possible pairings matching the query among the known character tags.

pairingDetails(characters: CharacterNames, matches: CharacterMatches) : PairingDetails
  Resolves the selected display names to the pairing's name, alternate names, parent identities, and any expected curated fandom.

pairingFandomMatches(expected: String | null, actual: String) : FandomMatch
  A curated character's fandom must match its expected fandom. An imported character may belong to any recorded fandom.

pairingTagSource(first: Tagging.Tag, second: Tagging.Tag, existing: Tagging.Tag) : PairingSource
  The tag and source identities for two character tags, the same in either order. The tag is the existing pairing if supplied.
```
