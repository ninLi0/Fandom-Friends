# Pairings

The editor [suggests a pairing](reaction:Pairings.Tags.Suggest) when the query
names two different characters from the tag list. Search accepts either order and
can recognize alternate names. Suggestions leave the database alone.

[Picking a pairing](reaction:Pairings.Tags.Add) looks up
[its characters](view:Pairings.Tags.PairingParents) and reuses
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
pairingChoices(text: String) : PairingChoices
  The canonical names and characters of possible pairings named by the query.

pairingDetails(characters: CharacterNames) : PairingDetails
  Resolves a pair of character names to its pairing name, alternative names, and each character's fandom.

pairingTagSource(first: Tagging.Tag, second: Tagging.Tag, existing: Tagging.Tag) : PairingSource
  The tag and source identities for two character tags, the same in either order. The tag is the existing pairing if supplied.
```
