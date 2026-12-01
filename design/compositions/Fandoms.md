# Fandoms

The bio editor lets signed-in users [search for more fandoms](reaction:Fandoms.Catalog.Search).
Looking up possible choices leaves the shared tag list alone.
[Choosing a fandom](reaction:Fandoms.Catalog.Add) checks the work in the external
catalog and returns its shared tag. Choosing the same work again returns the same
tag, so bios using that fandom can find each other. The editor adds the tag to the
draft and saves it in the usual way.

If the catalog misses a work, a person can
[request it for team review](reaction:Fandoms.Catalog.Request).

```endpoints
Fandoms.Catalog.Search at /fandoms/search
Fandoms.Catalog.Add at /fandoms/add
Fandoms.Catalog.Request at /fandoms/request
```
