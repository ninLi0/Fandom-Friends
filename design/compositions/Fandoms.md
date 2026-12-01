# Fandoms

The bio editor lets signed-in users [search for fandoms and characters](reaction:Fandoms.Catalog.Search).
Looking up possible choices leaves the shared tag list alone.
[Choosing a fandom](reaction:Fandoms.Catalog.Add) checks the work in the external
catalog and returns its shared tag and Wikimedia Commons picture when available.
Choosing the same work again returns the same tag and updates its picture when one is available.
The editor adds the tag to the draft and saves it in the usual way.

[Adding a character](reaction:Fandoms.Characters.AddCharacter) requires a
[fandom tag](view:Fandoms.Characters.FandomTag). The character is placed under
its confirmed fandom before it becomes available for other bios and pairing searches.

If the catalog misses a work, a person can
[request it for team review](reaction:Fandoms.Catalog.Request).

```endpoints
Fandoms.Catalog.Search at /fandoms/search
Fandoms.Catalog.Add at /fandoms/add
Fandoms.Catalog.Request at /fandoms/request
Fandoms.Characters.AddCharacter at /characters/add
```
