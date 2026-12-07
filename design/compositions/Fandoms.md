# Fandoms

The bio editor lets signed-in users [search for fandoms and characters](reaction:Fandoms.Catalog.Search).
Entering a character name followed by a fandom name can narrow the choices to
characters linked to that work, including when the full phrase has no catalog match.
Looking up possible choices leaves the shared tag list alone.
[Choosing a fandom](reaction:Fandoms.Catalog.Add) checks the work in the external
catalog and returns its shared tag and Wikimedia Commons picture when available.
Choosing the same work again returns the same tag and updates its picture when one is available.
The editor adds the tag to the draft and saves it in the usual way.

The editor can [search AniList or Wikimedia Commons artwork](reaction:Fandoms.Catalog.SearchPictures)
using a tag's name or text the user enters; Commons is searched when no source is named.
The results include source links and attribution.

[Adding a character](reaction:Fandoms.Characters.AddCharacter) makes it available
for other bios and pairing searches. The editor adds characters directly.
An existing association is kept. An API caller may supply an
[optional fandom tag](view:Fandoms.Characters.FandomTag); for a character that already exists,
it places the character under that fandom as well.

If the catalog misses a work, a person can
[request it for team review](reaction:Fandoms.Catalog.Request).

```endpoints
Fandoms.Catalog.Search at /fandoms/search
Fandoms.Catalog.SearchPictures at /fandoms/pictures/search
Fandoms.Catalog.Add at /fandoms/add
Fandoms.Catalog.Request at /fandoms/request
Fandoms.Characters.AddCharacter at /characters/add
```
