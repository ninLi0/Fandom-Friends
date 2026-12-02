<!-- Generated from the Fandom Friends assembly. Do not edit. -->
<!-- Manifest producer: @mit-sdg/sync-engine@1.2.0; concept specification: sync-engine.concept-specification@1; renderer: @mit-sdg/sync-engine@1.2.0. -->

# Fandom Friends — assembled read-back

_Assembled by sync-engine from registered concepts and composition. Edit the concept_
_specifications and composition source, then regenerate this file._

## Concepts

### Authenticating

Defined in [Authenticating](../design/concepts/Authenticating.md), line 1.

#### Actions

- `register(username: String, password: String) : returns (account: Account)`
  - Refuses `INVALID_USERNAME`: A username must contain 3 to 32 letters, numbers, underscores, or hyphens.
  - Refuses `WEAK_PASSWORD`: A password must contain 8 to 128 characters.
  - Refuses `USERNAME_TAKEN`: That username is already registered.
- `authenticate(username: String, password: String) : returns (account: Account)`
  - Refuses `INVALID_CREDENTIALS`: The username or password is incorrect.
- `beginDeletion(username: String, password: String) : returns (account: Account)`
  - Refuses `INVALID_CREDENTIALS`: The username or password is incorrect.
- `finishDeletion(account: Account) : returns (account: Account)`

#### Queries

- `_registered(username: String) : one (registered: Flag)`

#### Instances

- `Authenticating` — instance of `Authenticating` — [Fandom Friends application types](../design/types.md), line 23.

### Contacting

Defined in [Contacting](../design/concepts/Contacting.md), line 1.

#### Actions

- `set(owner: Owner, links: Links, discord: String) : returns (owner: Owner)`
  - Refuses `INVALID_CONTACT_LINKS`: Add up to five links, each with a label of 1 to 40 characters.
  - Refuses `INVALID_CONTACT_URL`: Use a full https:// profile URL without spaces or embedded login details.
  - Refuses `INVALID_DISCORD`: Use a Discord username of at most 64 characters, without spaces.

#### Queries

- `_get(owner: Owner) : one (links: Links, discord: String)`

#### Instances

- `Contacting` — instance of `Contacting` — [Fandom Friends application types](../design/types.md), line 63.
  - `Owner` is `Authenticating.Account` — [Fandom Friends application types](../design/types.md), line 64.

### Describing

Defined in [Describing](../design/concepts/Describing.md), line 1.

#### Actions

- `set(item: Item, name: String, text: String) : returns (item: Item)`
  - Refuses `INVALID_DESCRIPTION_NAME`: A display name must not be blank and must be at most 60 characters.
  - Refuses `INVALID_DESCRIPTION_TEXT`: A description must be at most 280 characters.
- `remove(item: Item) : returns (item: Item)`
- `setBoundaries(item: Item, boundaries: Boundaries) : returns (item: Item)`
  - Refuses `INVALID_BOUNDARIES`: Use up to ten nonblank boundary tags of at most 64 characters each.
- `clearItems(items: ItemList) : returns (items: ItemList)`

#### Queries

- `_get(item: Item) : one (name: String, text: String)`
- `_boundaries(item: Item) : one (boundaries: Boundaries)`

#### Instances

- `Describing` — instance of `Describing` — [Fandom Friends application types](../design/types.md), line 31.
  - `Item` is `Drafting.Draft` — [Fandom Friends application types](../design/types.md), line 32.
  - `ItemList` is `BioItems` — [Fandom Friends application types](../design/types.md), line 33.

### Drafting

Defined in [Drafting](../design/concepts/Drafting.md), line 1.

#### Actions

- `start(owner: User, name: String) : returns (draft: Draft)`
  - Refuses `INVALID_DRAFT_NAME`: A draft name must not be blank and must be at most 80 characters.
  - Refuses `DRAFT_NAME_TAKEN`: The owner already has a draft with this name.
- `rename(draft: Draft, name: String) : returns (draft: Draft)`
  - Refuses `DRAFT_NOT_FOUND`: There is no such draft.
  - Refuses `INVALID_DRAFT_NAME`: A draft name must not be blank and must be at most 80 characters.
  - Refuses `DRAFT_NAME_TAKEN`: The owner already has a draft with this name.
- `discard(draft: Draft) : returns (draft: Draft)`
  - Refuses `DRAFT_NOT_FOUND`: There is no such draft.
- `forget(owner: User) : returns (owner: User)`

#### Queries

- `_ownedItems(owner: User) : one (items: Items)`
- `_draftsOf(owner: User) : many (draft: Draft, name: String)`
- `_owner(draft: Draft) : optional (owner: User)`
- `_get(draft: Draft) : optional (owner: User, name: String)`

#### Instances

- `Drafting` — instance of `Drafting` — [Fandom Friends application types](../design/types.md), line 28.
  - `User` is `Authenticating.Account` — [Fandom Friends application types](../design/types.md), line 29.

### FandomCataloging

Defined in [FandomCataloging](../design/concepts/FandomCataloging.md), line 1.

#### Actions

- `search(text: String) : returns (candidates: Candidates)`
- `lookUp(id: String) : returns (source: String, name: String, aliases: Aliases, qualifier: String, picture: Picture)`
  - Refuses `FANDOM_NOT_FOUND`: This fandom could not be found in the catalog.
- `lookUpCharacter(id: String) : returns (source: String, name: String, aliases: Aliases, qualifier: String)`
  - Refuses `CHARACTER_NOT_FOUND`: This character could not be found in the catalog.
- `searchPictures(text: String) : returns (pictures: ArtworkChoices)`
- `lookUpPicture(title: String, target: String) : returns (target: String, artwork: Artwork)`
  - Refuses `PICTURE_NOT_FOUND`: This Commons image is no longer available for reuse.
- `request(name: String) : returns (requested: Flag)`

#### Instances

- `FandomCataloging` — instance of `FandomCataloging` — [Fandom Friends application types](../design/types.md), line 39.

### Grouping

Defined in [Grouping](../design/concepts/Grouping.md), line 1.

#### Actions

- `place(item: Item, parent: Item) : returns (item: Item, parent: Item)`
  - Refuses `GROUP_SAME_ITEM`: An item cannot be placed under itself.
  - Refuses `GROUP_ALREADY_PLACED`: The item is already placed under this parent.
  - Refuses `GROUP_CYCLE`: The item cannot be placed under a parent that already lies under it.
- `ensureParents(item: Item, parents: Parents) : returns (item: Item)`
  - Refuses `GROUP_SAME_ITEM`: An item cannot be placed under itself.
  - Refuses `GROUP_CYCLE`: The item cannot be placed under a parent that already lies under it.
- `remove(item: Item, parent: Item) : returns (item: Item, parent: Item)`
  - Refuses `GROUP_NOT_PLACED`: The item is not placed under this parent.

#### Queries

- `_under(item: Item) : many (member: Item, direct: Flag)`
- `_above(item: Item) : many (broader: Item, direct: Flag)`
- `_top() : many (item: Item)`

#### Instances

- `Grouping` — instance of `Grouping` — [Fandom Friends application types](../design/types.md), line 44.
  - `Item` is `Tagging.Tag` — [Fandom Friends application types](../design/types.md), line 45.

### Illustrating

Defined in [Illustrating](../design/concepts/Illustrating.md), line 1.

#### Actions

- `set(item: Item, tag: Tag, data: String, credit: String) : returns (item: Item, tag: Tag)`
  - Refuses `INVALID_PICTURE`: Choose a PNG, JPEG, or WebP image up to 2 MB and 16 megapixels.
  - Refuses `INVALID_PICTURE_CREDIT`: Use a picture credit of at most 100 characters on one line.
  - Refuses `TOO_MANY_PICTURES`: Add pictures to at most five tags in one bio.
- `remove(item: Item, tag: Tag) : returns (item: Item, tag: Tag)`
- `clear(item: Item) : returns (item: Item)`
- `clearItems(items: ItemList) : returns (items: ItemList)`

#### Queries

- `_pictures(item: Item) : many (tag: Tag, url: String, credit: String)`

#### Instances

- `Illustrating` — instance of `Illustrating` — [Fandom Friends application types](../design/types.md), line 58.
  - `Item` is `Drafting.Draft` — [Fandom Friends application types](../design/types.md), line 59.
  - `ItemList` is `BioItems` — [Fandom Friends application types](../design/types.md), line 60.
  - `Tag` is `Tagging.Tag` — [Fandom Friends application types](../design/types.md), line 61.

### Matching

Defined in [Matching](../design/concepts/Matching.md), line 1.

#### Actions

- `choose(user: User, other: User, interested: Flag) : returns (other: User, choice: Receipt)`
  - Refuses `SELF_MATCH`: You cannot choose your own card.
- `undoChoice(user: User, choice: Receipt) : returns (other: User)`
  - Refuses `NO_CHOICE`: That choice is no longer available to undo.
- `markSeen(user: User, other: User, notice: Notice) : returns (other: User)`
  - Refuses `NO_MATCH`: There is no mutual match to mark as seen.
- `undoPass(user: User, other: User) : returns (other: User)`
  - Refuses `NO_PASS`: There is no Pass to undo for this person.
- `forget(user: User) : returns (user: User)`

#### Queries

- `_reviewed(user: User, other: User) : optional (other: User)`
- `_matches(user: User) : many (other: User, seen: Flag, notice: Notice)`

#### Instances

- `Matching` — instance of `Matching` — [Fandom Friends application types](../design/types.md), line 55.
  - `User` is `Authenticating.Account` — [Fandom Friends application types](../design/types.md), line 56.

### Publishing

Defined in [Publishing](../design/concepts/Publishing.md), line 1.

#### Actions

- `claim(user: User, handle: String) : returns (user: User, handle: String)`
  - Refuses `HANDLE_ALREADY_CLAIMED`: You already have a handle.
  - Refuses `INVALID_HANDLE`: A handle must be 3 to 30 lowercase letters, digits, or hyphens.
  - Refuses `HANDLE_TAKEN`: That handle is already taken.
- `publish(publisher: User, item: Item) : returns (publisher: User, item: Item)`
  - Refuses `HANDLE_REQUIRED`: You need a handle before you can publish.
  - Refuses `ALREADY_PUBLISHED`: That item is already published.
- `list(publisher: User) : returns (publisher: User)`
  - Refuses `NOTHING_PUBLISHED`: You have not published anything.
  - Refuses `ALREADY_LISTED`: Your published item is already listed.
- `unlist(publisher: User) : returns (publisher: User)`
  - Refuses `NOT_LISTED`: You have nothing listed.
- `unpublish(publisher: User) : returns (publisher: User, item: Item)`
  - Refuses `NOTHING_PUBLISHED`: You have not published anything.
- `release(user: User) : returns (user: User)`
  - Refuses `NO_HANDLE`: You do not have a handle.
  - Refuses `STILL_PUBLISHED`: Unpublish your item before you release your handle.
- `forget(user: User) : returns (user: User)`

#### Queries

- `_byHandle(handle: String) : optional (user: User)`
- `_handle(user: User) : optional (handle: String)`
- `_published(publisher: User) : optional (item: Item, listed: Flag)`
- `_publisherOf(item: Item) : optional (publisher: User)`
- `_listed() : many (publisher: User, item: Item, listedOn: DateTime)`

#### Instances

- `Publishing` — instance of `Publishing` — [Fandom Friends application types](../design/types.md), line 51.
  - `Item` is `Drafting.Draft` — [Fandom Friends application types](../design/types.md), line 53.
  - `User` is `Authenticating.Account` — [Fandom Friends application types](../design/types.md), line 52.

### Sessioning

Defined in [Sessioning](../design/concepts/Sessioning.md), line 1.

#### Actions

- `start(subject: Subject) : returns (session: Session, expiresAt: DateTime)`
- `use(session: Session) : returns (subject: Subject)`
  - Refuses `NOT_SIGNED_IN`: Your session has ended. Sign in again.
- `end(session: Session) : returns (session: Session)`
  - Refuses `NOT_SIGNED_IN`: Your session has ended. Sign in again.
- `endAll(subject: Subject) : returns (subject: Subject)`

#### Instances

- `Sessioning` — instance of `Sessioning` — [Fandom Friends application types](../design/types.md), line 25.
  - `Subject` is `Authenticating.Account` — [Fandom Friends application types](../design/types.md), line 26.

### Synonymizing

Defined in [Synonymizing](../design/concepts/Synonymizing.md), line 1.

#### Actions

- `link(item: Item, canonical: Item) : returns (item: Item, canonical: Item)`
  - Refuses `SYNONYM_OF_ITSELF`: An item cannot be its own canonical item.
  - Refuses `SYNONYM_ALREADY_LINKED`: The item already has a canonical item.
  - Refuses `SYNONYM_CANONICAL_LINKED`: The canonical item has a canonical item of its own.
  - Refuses `SYNONYM_IS_CANONICAL`: The item is the canonical item of another item.
- `unlink(item: Item) : returns (item: Item)`
  - Refuses `SYNONYM_NOT_LINKED`: The item has no canonical item.

#### Queries

- `_same(item: Item) : many (other: Item)`
- `_canonical(item: Item) : one (canonical: Item)`

#### Instances

- `Synonymizing` — instance of `Synonymizing` — [Fandom Friends application types](../design/types.md), line 41.
  - `Item` is `Tagging.Tag` — [Fandom Friends application types](../design/types.md), line 42.

### Tagging

Defined in [Tagging](../design/concepts/Tagging.md), line 1.

#### Actions

- `define(name: String) : returns (tag: Tag)`
  - Refuses `INVALID_TAG_NAME`: A tag name must not be blank and must be at most 64 characters.
- `defineSourced(source: String, name: String, aliases: Names, qualifier: String, picture?: Picture | null) : returns (tag: Tag, name: String, picture: Picture)`
- `defineCharacter(source: String, name: String, aliases: Names, qualifier: String, parent?: Tag | null) : returns (tag: Tag, parents: Parents)`
  - Refuses `TAG_NOT_FOUND`: There is no such tag.
- `publishCharacter(tag: Tag) : returns (tag: Tag, name: String, parent: Tag | null)`
  - Refuses `TAG_NOT_FOUND`: There is no such tag.
- `rename(tag: Tag, name: String) : returns (tag: Tag)`
  - Refuses `TAG_NOT_FOUND`: There is no such tag.
  - Refuses `INVALID_TAG_NAME`: A tag name must not be blank and must be at most 64 characters.
- `retire(tag: Tag) : returns (tag: Tag)`
  - Refuses `TAG_NOT_FOUND`: There is no such tag.
- `add(item: Item, tag: Tag) : returns (item: Item, tag: Tag)`
  - Refuses `TAG_NOT_FOUND`: There is no such tag.
  - Refuses `TAG_ALREADY_ADDED`: The item already has this tag.
- `remove(item: Item, tag: Tag) : returns (item: Item, tag: Tag)`
  - Refuses `TAG_NOT_ADDED`: The item does not have this tag.
- `setFavorite(item: Item, tag: Tag, favorite: Flag) : returns (item: Item, tag: Tag)`
  - Refuses `TAG_NOT_FOUND`: There is no such tag.
  - Refuses `TAG_NOT_ADDED`: The item does not have this tag.
- `clearItems(items: ItemList) : returns (items: ItemList)`
- `setArtwork(item: Item, tag: Tag, artwork: Artwork) : returns (item: Item, tag: Tag)`
  - Refuses `ARTWORK_TAG_UNAVAILABLE`: Choose an imported fandom or character attached to this bio.

#### Queries

- `_suggest(text: String, limit?: Number | null) : many (tag: Tag, name: String)`
- `_named(names: Names) : many (tag: Tag, name: String)`
- `_withName(name: String) : many (tag: Tag, name: String)`
- `_catalogCharacter(tag: Tag) : optional (tag: Tag)`
- `_characters(names: Names, curatedNames: Names) : one (matches: Characters)`
- `_get(tag: Tag) : optional (name: String)`
- `_picture(tag: Tag) : optional (picture: Picture)`
- `_artworkTarget(item: Item, tag: Tag) : optional (tag: Tag)`
- `_tagsOf(item: Item) : many (tag: Tag, name: String)`
- `_cardTagsOf(item: Item) : many (tag: Tag, name: String, picture: Picture, favorite: Flag, artwork: Artwork | null)`
- `_itemsWith(tag: Tag) : many (item: Item)`

#### Instances

- `Tagging` — instance of `Tagging` — [Fandom Friends application types](../design/types.md), line 35.
  - `Item` is `Drafting.Draft` — [Fandom Friends application types](../design/types.md), line 36.
  - `ItemList` is `BioItems` — [Fandom Friends application types](../design/types.md), line 37.

### Templating

Defined in [Templating](../design/concepts/Templating.md), line 1.

#### Actions

- `define(name: String, layout: String, font: String, palette: String) : returns (template: Template)`
  - Refuses `INVALID_TEMPLATE_NAME`: A template name must not be blank and must be at most 64 characters.
  - Refuses `INVALID_LOOK_LAYOUT`: A layout must not be blank and must be at most 64 characters.
  - Refuses `INVALID_LOOK_FONT`: A font must not be blank and must be at most 64 characters.
  - Refuses `INVALID_LOOK_PALETTE`: A palette must not be blank and must be at most 64 characters.
  - Refuses `TEMPLATE_NAME_TAKEN`: Another template already has that name.
- `revise(template: Template, font: String, palette: String) : returns (template: Template)`
  - Refuses `TEMPLATE_NOT_FOUND`: There is no such template.
  - Refuses `INVALID_LOOK_FONT`: A font must not be blank and must be at most 64 characters.
  - Refuses `INVALID_LOOK_PALETTE`: A palette must not be blank and must be at most 64 characters.
- `makeDefault(template: Template) : returns (template: Template)`
  - Refuses `TEMPLATE_NOT_FOUND`: There is no such template.
  - Refuses `TEMPLATE_ALREADY_DEFAULT`: That template is already the default.
- `retire(template: Template) : returns (template: Template)`
  - Refuses `TEMPLATE_NOT_FOUND`: There is no such template.
  - Refuses `TEMPLATE_IS_DEFAULT`: The default template cannot be retired.
  - Refuses `TEMPLATE_IN_USE`: A template that an item uses cannot be retired.
- `apply(item: Item, template: Template) : returns (item: Item, template: Template)`
  - Refuses `TEMPLATE_NOT_FOUND`: There is no such template.
  - Refuses `TEMPLATE_ALREADY_APPLIED`: The item already has this template.
- `setFont(item: Item, font: String) : returns (item: Item)`
  - Refuses `INVALID_LOOK_FONT`: A font must not be blank and must be at most 64 characters.
- `setPalette(item: Item, palette: String) : returns (item: Item)`
  - Refuses `INVALID_LOOK_PALETTE`: A palette must not be blank and must be at most 64 characters.
- `reset(item: Item) : returns (item: Item)`
  - Refuses `LOOK_NOT_CUSTOMIZED`: The item has no font or palette of its own.
- `remove(item: Item) : returns (item: Item)`
  - Refuses `LOOK_NOT_SET`: The item has no template, font, or palette.
- `clearItems(items: ItemList) : returns (items: ItemList)`

#### Queries

- `_templates() : many (template: Template, name: String, layout: String, font: String, palette: String, default: Flag)`
- `_look(item: Item) : optional (template: Template, layout: String, font: String, palette: String)`
- `_styled(item: Item) : one (styled: Flag)`
- `_overrides(item: Item) : one (font: String | null, palette: String | null)`

#### Instances

- `Templating` — instance of `Templating` — [Fandom Friends application types](../design/types.md), line 47.
  - `Item` is `Drafting.Draft` — [Fandom Friends application types](../design/types.md), line 48.
  - `ItemList` is `BioItems` — [Fandom Friends application types](../design/types.md), line 49.

## Application types

Concrete types:

- `BioItems` — [Fandom Friends application types](../design/types.md), line 18.

## Computations

- `pairingChoices(text: String, matches: CharacterMatches) : PairingChoices` — [Pairings](../design/compositions/Pairings.md), line 31.
- `pairingDetails(characters: CharacterNames, matches: CharacterMatches) : PairingDetails` — [Pairings](../design/compositions/Pairings.md), line 34.
- `pairingLookupNames(text?: String, characters?: CharacterNames) : PairingLookup` — [Pairings](../design/compositions/Pairings.md), line 28.
- `pairingTagSource(first: Tagging.Tag, second: Tagging.Tag, existing: Tagging.Tag) : PairingSource` — [Pairings](../design/compositions/Pairings.md), line 37.
- `searchedTagAt(tags: TagList, at: Number) : SearchedTag` — [Discovery](../design/compositions/Discovery.md), line 30.
- `searchedTags(tags: TagList) : TagList` — [Discovery](../design/compositions/Discovery.md), line 27.

## Views

_Views name reusable conditions. Multiple `where` blocks are alternatives._

### a canonical tag directly on (bio)

Authored path: `Discovery.Matching.ExactTag`.
- Covered by [Discovery](../design/compositions/Discovery.md), line 15.

```view
a canonical tag directly on (bio) — inputs (bio); outputs (main); bindings (worded) — answers any number of (main)
  where
    Tagging._tagsOf (item: bio) has (tag: worded)
    Synonymizing._canonical (item: worded) has (canonical: main)
```

### (bio) counts as having (main)

Authored path: `Discovery.Matching.CountsAsHaving`.
- Covered by [Discovery](../design/compositions/Discovery.md), line 14.

```view
(bio) counts as having (main) — inputs (bio); outputs (main); bindings (worded, wanted, broader) — answers any number of (main)
  where view "a canonical tag directly on (bio)" with (bio) has (main)
  where
    Tagging._tagsOf (item: bio) has (tag: worded)
    Synonymizing._same (item: worded) has (other: wanted)
    Grouping._above (item: wanted) has (broader)
    Synonymizing._canonical (item: broader) has (canonical: main)
```

### (bio) is one of (user)'s saved bios

Authored path: `Bios.Keeping.OwnBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 7.

```view
(bio) is one of (user)'s saved bios — inputs (user, bio); outputs (); bindings ()
  where Drafting._owner (draft: bio) has (owner: user)
```

### (bio) lacks one of (tags)

Authored path: `Discovery.Matching.LacksASearchedTag`.
- Covered by [Discovery](../design/compositions/Discovery.md), line 19.

```view
(bio) lacks one of (tags) — inputs (bio, tags); outputs (); bindings (tag, main)
  where
    (found: true, tag) is searchedTagAt (at: 0, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 1, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 2, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 3, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 4, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 5, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 6, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 7, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 8, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
  where
    (found: true, tag) is searchedTagAt (at: 9, tags)
    Synonymizing._canonical (item: tag) has (canonical: main)
    no view "(bio) counts as having (main)" with (bio) has (main)
```

### (tag) is blank or a fandom tag

Authored path: `Fandoms.Characters.FandomTag`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 16.

```view
(tag) is blank or a fandom tag — inputs (tag); outputs (); bindings ()
  where tag is among [null]
  where
    Tagging._get (tag)
    Synonymizing._canonical (item: tag) has (canonical: tag)
    no Grouping._above (item: tag)
    no Tagging._catalogCharacter (tag)
    no Tagging._withName (name: "Interests") has (tag)
```

### (viewer) has a displayed bio open to new friends

Authored path: `Matching.CanChoose`.
- Covered by [Matching](../design/compositions/Matching.md), line 31.

```view
(viewer) has a displayed bio open to new friends — inputs (viewer); outputs (); bindings ()
  where Publishing._published (publisher: viewer) has (listed: true)
```

### a canonical tag shared by (viewer)'s published bio and (bio)

Authored path: `Matching.ExactOverlap`.
- Covered by [Matching](../design/compositions/Matching.md), line 12.

```view
a canonical tag shared by (viewer)'s published bio and (bio) — inputs (viewer, bio); outputs (main); bindings (source) — answers any number of (main)
  where
    Publishing._published (publisher: viewer) has (item: source)
    view "a canonical tag directly on (bio)" with (bio: source) has (main)
    view "a canonical tag directly on (bio)" with (bio) has (main)
```

### a mutual match with a published bio for (viewer)

Authored path: `Matching.AvailableMatch`.
- Covered by [Matching](../design/compositions/Matching.md), line 63.

```view
a mutual match with a published bio for (viewer) — inputs (viewer); outputs (other, bio, handle, seen, notice); bindings () — answers any number of (other, bio, handle, seen, notice)
  where
    Matching._matches (user: viewer) has (notice, other, seen)
    Publishing._published (publisher: other) has (item: bio)
    Publishing._handle (user: other) has (handle)
```

### an inferred series shared by (viewer)'s published bio and (bio)

Authored path: `Matching.SeriesOverlap`.
- Covered by [Matching](../design/compositions/Matching.md), line 13.

```view
an inferred series shared by (viewer)'s published bio and (bio) — inputs (viewer, bio); outputs (main); bindings (source) — answers any number of (main)
  where
    Publishing._published (publisher: viewer) has (item: source)
    view "(bio) counts as having (main)" with (bio: source) has (main)
    view "(tag) is blank or a fandom tag" with (tag: main)
    view "(bio) counts as having (main)" with (bio) has (main)
    no view "a canonical tag shared by (viewer)'s published bio and (bio)" with (bio, viewer) has (main)
```

### the available match card at (handle) for (viewer) with (bio)

Authored path: `Matching.EligibleTarget`.
- Covered by [Matching](../design/compositions/Matching.md), line 33.

```view
the available match card at (handle) for (viewer) with (bio) — inputs (viewer, handle, bio); outputs (other); bindings () — answers at most one (other)
  where
    Publishing._byHandle (handle) has (user: other)
    Publishing._published (publisher: other) has (item: bio, listed: true)
    no Publishing._publisherOf (item: bio) has (publisher: viewer)
```

### the bio shown at (handle)

Authored path: `Sharing.PublicCards.PublicBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 42.

```view
the bio shown at (handle) — inputs (handle); outputs (bio); bindings (person) — answers at most one (bio)
  where
    Publishing._byHandle (handle) has (user: person)
    Publishing._published (publisher: person) has (item: bio)
```

### the character (tag) satisfies its expected fandom (expected)

Authored path: `Pairings.Tags.MatchesCharacterFandom`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 11.

```view
the character (tag) satisfies its expected fandom (expected) — inputs (tag, expected); outputs (); bindings (fandom)
  where expected is among [null]
  where
    Grouping._above (item: tag) has (broader: fandom, direct: true)
    Tagging._get (tag: fandom) has (name: expected)
```

### the imported tag (tag) stands for on (bio)

Authored path: `Bios.Tagging.ArtworkTarget`.
- Covered by [Bios](../design/compositions/Bios.md), line 65.

```view
the imported tag (tag) stands for on (bio) — inputs (bio, tag); outputs (main); bindings () — answers at most one (main)
  where
    Synonymizing._canonical (item: tag) has (canonical: main)
    Tagging._artworkTarget (item: bio, tag: main)
```

### the pairing and parents for (characters)

Authored path: `Pairings.Tags.PairingParents`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 10.

```view
the pairing and parents for (characters) — inputs (characters); outputs (name, first, second, aliases); bindings (names, curatedNames, matches, firstFandom, secondFandom) — answers at most one (name, first, second, aliases)
  where
    (curatedNames, names) is pairingLookupNames (characters)
    Tagging._characters (curatedNames, names) has (matches)
    (aliases, first, firstFandom, found: true, name, second, secondFandom) is pairingDetails (characters, matches)
    view "the character (tag) satisfies its expected fandom (expected)" with (expected: firstFandom, tag: first)
    view "the character (tag) satisfies its expected fandom (expected)" with (expected: secondFandom, tag: second)
```

### the tag called (name) directly under (first) and (second)

Authored path: `Pairings.Tags.StoredPairing`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 13.

```view
the tag called (name) directly under (first) and (second) — inputs (name, first, second); outputs (tag); bindings () — answers at most one (tag)
  where
    Tagging._withName (name) has (tag)
    Grouping._above (item: tag) has (broader: first, direct: true)
    Grouping._above (item: tag) has (broader: second, direct: true)
```

## Formers

_Formers name result shapes evaluated when asked. The source former owns_
_the authored explanation; this section records the generated shape._

### how (user) is sharing

Authored path: `Sharing.Displaying.SharingStatus`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 22.

```former
Former "how (user) is sharing" — inputs (user); bindings (handle, bio, open); promises exactly one record — forms:
  a record of
    where whether Publishing._handle (user) has (handle)
    where whether Publishing._published (publisher: user) has (item: bio, listed: open)
    displayed: bio
    handle
    open
```

### the available match notices for (viewer)

Authored path: `Matching.Updates`.
- Covered by [Matching](../design/compositions/Matching.md), line 64.

```former
Former "the available match notices for (viewer)" — inputs (viewer); bindings (other, handle, seen, notice); promises exactly one record — forms:
  each view "a mutual match with a published bio for (viewer)" with (viewer) has (handle, notice, other, seen)
    form a record of
      handle
      match: other
      notice
      seen
```

### the card of (bio)

Authored path: `Bios.Keeping.Card`.
- Covered by [Bios](../design/compositions/Bios.md), line 16.

```former
Former "the card of (bio)" — inputs (bio); bindings (displayName, note, boundaries, pictureTag, pictureUrl, pictureCredit, tag, name, picture, favorite, artwork, broader, direct, broaderName, template, layout, font, palette); promises exactly one record — forms:
  a record of
    where Describing._get (item: bio) has (name: displayName, text: note)
    where Describing._boundaries (item: bio) has (boundaries)
    where whether Templating._look (item: bio) has (font, layout, palette, template)
    boundaries
    displayName
    look: a record of
      font
      layout
      palette
      template
    note
    pictures: each Illustrating._pictures (item: bio) has (credit: pictureCredit, tag: pictureTag, url: pictureUrl)
      where Tagging._cardTagsOf (item: bio) has (favorite: true, tag: pictureTag)
      form a record of
        credit: pictureCredit
        tag: pictureTag
        url: pictureUrl
    tags: each Tagging._cardTagsOf (item: bio) has (artwork, favorite, name, picture, tag)
      form a record of
        artwork
        favorite
        name
        picture
        tag
        under: each Grouping._above (item: tag) has (broader, direct)
          where Tagging._get (tag: broader) has (name: broaderName)
          form a record of
            direct
            name: broaderName
            tag: broader
```

### the contact details of (owner)

Authored path: `Contacts.ContactDetails`.
- Covered by [Contact details](../design/compositions/Contacts.md), line 4.

```former
Former "the contact details of (owner)" — inputs (owner); bindings (links, discord); promises exactly one record — forms:
  a record of
    where Contacting._get (owner) has (discord, links)
    discord
    links
```

### the direct parent tags of (tag)

Authored path: `Vocabulary.Tags.TagParents`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 14.

```former
Former "the direct parent tags of (tag)" — inputs (tag); bindings (parent, name); promises exactly one record — forms:
  each Grouping._above (item: tag) has (broader: parent, direct: true)
    where Tagging._get (tag: parent) has (name)
    form a record of
      name
      tag: parent
```

### the font and palette overrides of (bio)

Authored path: `Bios.Keeping.LookOverrides`.
- Covered by [Bios](../design/compositions/Bios.md), line 20.

```former
Former "the font and palette overrides of (bio)" — inputs (bio); bindings (font, palette); promises exactly one record — forms:
  a record of
    where Templating._overrides (item: bio) has (font, palette)
    font
    palette
```

### the mutual matches with available cards for (viewer)

Authored path: `Matching.Matches`.
- Covered by [Matching](../design/compositions/Matching.md), line 52.

```former
Former "the mutual matches with available cards for (viewer)" — inputs (viewer); bindings (other, bio, handle, seen, notice); promises exactly one record — forms:
  each view "a mutual match with a published bio for (viewer)" with (viewer) has (bio, handle, notice, other, seen)
    form a record of
      card: former "the card of (bio)" with (bio)
      contacts: former "the contact details of (owner)" with (owner: other)
      handle
      match: other
      notice
      seen
```

### the people open to new friends matching (tags) for (viewer)

Authored path: `Discovery.Searching.Matches`.
- Covered by [Discovery](../design/compositions/Discovery.md), line 5.

```former
Former "the people open to new friends matching (tags) for (viewer)" — inputs (viewer, tags); bindings (person, bio, listedOn, handle); promises exactly one record — forms:
  each Publishing._listed () has (item: bio, listedOn, publisher: person)
    where Publishing._handle (user: person) has (handle)
    where no Publishing._publisherOf (item: bio) has (publisher: viewer)
    where no view "(bio) lacks one of (tags)" with (bio, tags)
    form a record of
      card: former "the card of (bio)" with (bio)
      handle
      listedOn
```

### the saved bios of (user)

Authored path: `Bios.Keeping.SavedBios`.
- Covered by [Bios](../design/compositions/Bios.md), line 12.

```former
Former "the saved bios of (user)" — inputs (user); bindings (bio, name); promises exactly one record — forms:
  each Drafting._draftsOf (owner: user) has (draft: bio, name)
    form a record of
      bio
      name
```

### the tags matching (text) up to (limit)

Authored path: `Vocabulary.Tags.MatchingTags`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 8.

```former
Former "the tags matching (text) up to (limit)" — inputs (text, limit); bindings (tag, name, main, mainName); promises exactly one record — forms:
  each Tagging._suggest (limit, text) has (name, tag)
    where Synonymizing._canonical (item: tag) has (canonical: main)
    where Tagging._get (tag: main) has (name: mainName)
    form a record of
      main
      mainName
      name
      tag
```

### the templates

Authored path: `Vocabulary.Templates.AllTemplates`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 22.

```former
Former "the templates" — inputs (); bindings (template, name, layout, font, palette, isDefault); promises exactly one record — forms:
  each Templating._templates () has (default: isDefault, font, layout, name, palette, template)
    form a record of
      default: isDefault
      font
      layout
      name
      palette
      template
```

### the unreviewed cards for (viewer)

Authored path: `Matching.Candidates`.
- Covered by [Matching](../design/compositions/Matching.md), line 4.

```former
Former "the unreviewed cards for (viewer)" — inputs (viewer); bindings (other, bio, handle, exact, series); promises exactly one record — forms:
  each Publishing._listed () has (item: bio, publisher: other)
    where no Publishing._publisherOf (item: bio) has (publisher: viewer)
    where no Matching._reviewed (other, user: viewer)
    where Publishing._handle (user: other) has (handle)
    form a record of
      bio
      card: former "the card of (bio)" with (bio)
      exactTags: the distinct exact of each view "a canonical tag shared by (viewer)'s published bio and (bio)" with (bio, viewer) has (main: exact)
      handle
      inferredSeries: the distinct series of each view "an inferred series shared by (viewer)'s published bio and (bio)" with (bio, viewer) has (main: series)
```

## Reactions

### Accounts.Delete

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when RequestBoundary.request (password, path: "/account/delete", requestId, username)
then
  Authenticating.beginDeletion (password, username)
```

### Accounts.Delete#10

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Illustrating.clearItems (items), asked by Accounts.Delete#9
where
  earlier, Authenticating.beginDeletion (password, username, account), asked by Accounts.Delete
then
  Drafting.forget (owner: account)
```

### Accounts.Delete#11

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Drafting.forget (owner: account), asked by Accounts.Delete#10
then
  Sessioning.endAll (subject: account)
```

### Accounts.Delete#12

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Sessioning.endAll (subject: account), asked by Accounts.Delete#11
then
  Authenticating.finishDeletion (account)
```

### Accounts.Delete#13

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Authenticating.finishDeletion (account), asked by Accounts.Delete#12
where
  earlier, RequestBoundary.request (password, path: "/account/delete", requestId, username)
then
  RequestBoundary.respond (deleted: true, requestId, signedOut: true)
```

### Accounts.Delete#2

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Authenticating.beginDeletion (password, username, account), asked by Accounts.Delete
then
  Sessioning.endAll (subject: account)
```

### Accounts.Delete#3

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Sessioning.endAll (subject: account), asked by Accounts.Delete#2
then
  Publishing.forget (user: account)
```

### Accounts.Delete#4

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Publishing.forget (user: account), asked by Accounts.Delete#3
then
  Matching.forget (user: account)
```

### Accounts.Delete#5

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Matching.forget (user: account), asked by Accounts.Delete#4
then
  Contacting.set (discord: "", links: [], owner: account)
```

### Accounts.Delete#6

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Contacting.set (discord: "", links: [], owner: account), asked by Accounts.Delete#5
where
  Drafting._ownedItems (owner: account) has (items)
then
  Describing.clearItems (items)
```

### Accounts.Delete#7

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Describing.clearItems (items), asked by Accounts.Delete#6
then
  Tagging.clearItems (items)
```

### Accounts.Delete#8

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Tagging.clearItems (items), asked by Accounts.Delete#7
then
  Templating.clearItems (items)
```

### Accounts.Delete#9

Authored path: `Accounts.Delete`.
- Covered by [Accounts](../design/compositions/Accounts.md), line 3.
- Covered by [Accounts](../design/compositions/Accounts.md), line 11.

```reaction
when Templating.clearItems (items), asked by Accounts.Delete#8
then
  Illustrating.clearItems (items)
```

### Bios.Discarding.DiscardBio

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Discarding.DiscardBio:displayed-bio#2

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Discarding.DiscardBio
where
  earlier, RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  Publishing._publisherOf (item: bio) has (publisher: user)
then
  Publishing.unpublish (publisher: user)
```

### Bios.Discarding.DiscardBio:displayed-bio#3

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when Publishing.unpublish (publisher: user), asked by Bios.Discarding.DiscardBio:displayed-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
then
  Drafting.discard (draft: bio)
```

### Bios.Discarding.DiscardBio:displayed-bio#4

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when Drafting.discard (draft: bio), asked by Bios.Discarding.DiscardBio:displayed-bio#3
where
  earlier, RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
then
  RequestBoundary.respond (bio, requestId)
```

### Bios.Discarding.DiscardBio:not-own-bio#2

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Discarding.DiscardBio
where
  earlier, RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Discarding.DiscardBio:undisplayed-bio#2

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Discarding.DiscardBio
where
  earlier, RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  no Publishing._publisherOf (item: bio) has (publisher: user)
then
  Drafting.discard (draft: bio)
```

### Bios.Discarding.DiscardBio:undisplayed-bio#3

Authored path: `Bios.Discarding.DiscardBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 46.
- Covered by [Bios](../design/compositions/Bios.md), line 55.

```reaction
when Drafting.discard (draft: bio), asked by Bios.Discarding.DiscardBio:undisplayed-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/discard", requestId, session)
then
  RequestBoundary.respond (bio, requestId)
```

### Bios.Discarding.DiscardedBioLosesItsDetails

Authored path: `Bios.Discarding.DiscardedBioLosesItsDetails`.
- Covered by [Bios](../design/compositions/Bios.md), line 51.

```reaction
when Drafting.discard (draft: bio)
then
  Describing.remove (item: bio)
```

### Bios.Discarding.DiscardedBioLosesItsLook

Authored path: `Bios.Discarding.DiscardedBioLosesItsLook`.
- Covered by [Bios](../design/compositions/Bios.md), line 50.

```reaction
when Drafting.discard (draft: bio)
where
  Templating._styled (item: bio) has (styled: true)
then
  Templating.remove (item: bio)
```

### Bios.Discarding.DiscardedBioLosesItsTags

Authored path: `Bios.Discarding.DiscardedBioLosesItsTags`.
- Covered by [Bios](../design/compositions/Bios.md), line 49.

```reaction
when Drafting.discard (draft: bio)
where
  Tagging._tagsOf (item: bio) has (tag)
then
  Tagging.remove (item: bio, tag)
```

### Bios.Keeping.ListBios

Authored path: `Bios.Keeping.ListBios`.
- Covered by [Bios](../design/compositions/Bios.md), line 11.
- Covered by [Bios](../design/compositions/Bios.md), line 38.

```reaction
when RequestBoundary.request (path: "/bios/list", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Keeping.ListBios#2

Authored path: `Bios.Keeping.ListBios`.
- Covered by [Bios](../design/compositions/Bios.md), line 11.
- Covered by [Bios](../design/compositions/Bios.md), line 38.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.ListBios
where
  earlier, RequestBoundary.request (path: "/bios/list", requestId, session)
then
  RequestBoundary.respond (bios: former "the saved bios of (user)" with (user), requestId)
```

### Bios.Keeping.RenameBio

Authored path: `Bios.Keeping.RenameBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 14.
- Covered by [Bios](../design/compositions/Bios.md), line 41.

```reaction
when RequestBoundary.request (bio, name, path: "/bios/rename", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Keeping.RenameBio:not-own-bio#2

Authored path: `Bios.Keeping.RenameBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 14.
- Covered by [Bios](../design/compositions/Bios.md), line 41.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.RenameBio
where
  earlier, RequestBoundary.request (bio, name, path: "/bios/rename", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Keeping.RenameBio:own-bio#2

Authored path: `Bios.Keeping.RenameBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 14.
- Covered by [Bios](../design/compositions/Bios.md), line 41.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.RenameBio
where
  earlier, RequestBoundary.request (bio, name, path: "/bios/rename", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Drafting.rename (draft: bio, name)
```

### Bios.Keeping.RenameBio:own-bio#3

Authored path: `Bios.Keeping.RenameBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 14.
- Covered by [Bios](../design/compositions/Bios.md), line 41.

```reaction
when Drafting.rename (draft: bio, name), asked by Bios.Keeping.RenameBio:own-bio#2
where
  earlier, RequestBoundary.request (bio, name, path: "/bios/rename", requestId, session)
then
  RequestBoundary.respond (bio, requestId)
```

### Bios.Keeping.SetBioBoundaries

Authored path: `Bios.Keeping.SetBioBoundaries`.
- Covered by [Bios](../design/compositions/Bios.md), line 30.
- Covered by [Bios](../design/compositions/Bios.md), line 43.

```reaction
when RequestBoundary.request (bio, boundaries, path: "/bios/boundaries", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Keeping.SetBioBoundaries:not-own-bio#2

Authored path: `Bios.Keeping.SetBioBoundaries`.
- Covered by [Bios](../design/compositions/Bios.md), line 30.
- Covered by [Bios](../design/compositions/Bios.md), line 43.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.SetBioBoundaries
where
  earlier, RequestBoundary.request (bio, boundaries, path: "/bios/boundaries", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Keeping.SetBioBoundaries:own-bio#2

Authored path: `Bios.Keeping.SetBioBoundaries`.
- Covered by [Bios](../design/compositions/Bios.md), line 30.
- Covered by [Bios](../design/compositions/Bios.md), line 43.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.SetBioBoundaries
where
  earlier, RequestBoundary.request (bio, boundaries, path: "/bios/boundaries", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Describing.setBoundaries (boundaries, item: bio)
```

### Bios.Keeping.SetBioBoundaries:own-bio#3

Authored path: `Bios.Keeping.SetBioBoundaries`.
- Covered by [Bios](../design/compositions/Bios.md), line 30.
- Covered by [Bios](../design/compositions/Bios.md), line 43.

```reaction
when Describing.setBoundaries (boundaries, item: bio), asked by Bios.Keeping.SetBioBoundaries:own-bio#2
where
  earlier, RequestBoundary.request (bio, boundaries, path: "/bios/boundaries", requestId, session)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Keeping.SetBioDetails

Authored path: `Bios.Keeping.SetBioDetails`.
- Covered by [Bios](../design/compositions/Bios.md), line 25.
- Covered by [Bios](../design/compositions/Bios.md), line 42.

```reaction
when RequestBoundary.request (bio, displayName, note, path: "/bios/details", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Keeping.SetBioDetails:not-own-bio#2

Authored path: `Bios.Keeping.SetBioDetails`.
- Covered by [Bios](../design/compositions/Bios.md), line 25.
- Covered by [Bios](../design/compositions/Bios.md), line 42.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.SetBioDetails
where
  earlier, RequestBoundary.request (bio, displayName, note, path: "/bios/details", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Keeping.SetBioDetails:own-bio#2

Authored path: `Bios.Keeping.SetBioDetails`.
- Covered by [Bios](../design/compositions/Bios.md), line 25.
- Covered by [Bios](../design/compositions/Bios.md), line 42.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.SetBioDetails
where
  earlier, RequestBoundary.request (bio, displayName, note, path: "/bios/details", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Describing.set (item: bio, name: displayName, text: note)
```

### Bios.Keeping.SetBioDetails:own-bio#3

Authored path: `Bios.Keeping.SetBioDetails`.
- Covered by [Bios](../design/compositions/Bios.md), line 25.
- Covered by [Bios](../design/compositions/Bios.md), line 42.

```reaction
when Describing.set (item: bio, name: displayName, text: note), asked by Bios.Keeping.SetBioDetails:own-bio#2
where
  earlier, RequestBoundary.request (bio, displayName, note, path: "/bios/details", requestId, session)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Keeping.StartBio

Authored path: `Bios.Keeping.StartBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 13.
- Covered by [Bios](../design/compositions/Bios.md), line 39.

```reaction
when RequestBoundary.request (name, path: "/bios/start", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Keeping.StartBio#2

Authored path: `Bios.Keeping.StartBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 13.
- Covered by [Bios](../design/compositions/Bios.md), line 39.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.StartBio
where
  earlier, RequestBoundary.request (name, path: "/bios/start", requestId, session)
then
  Drafting.start (name, owner: user)
```

### Bios.Keeping.StartBio#3

Authored path: `Bios.Keeping.StartBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 13.
- Covered by [Bios](../design/compositions/Bios.md), line 39.

```reaction
when Drafting.start (name, owner: user, draft: bio), asked by Bios.Keeping.StartBio#2
where
  earlier, RequestBoundary.request (name, path: "/bios/start", requestId, session)
then
  RequestBoundary.respond (bio, requestId)
```

### Bios.Keeping.ViewBio

Authored path: `Bios.Keeping.ViewBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 15.
- Covered by [Bios](../design/compositions/Bios.md), line 40.

```reaction
when RequestBoundary.request (bio, path: "/bios/view", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Keeping.ViewBio:not-own-bio#2

Authored path: `Bios.Keeping.ViewBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 15.
- Covered by [Bios](../design/compositions/Bios.md), line 40.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.ViewBio
where
  earlier, RequestBoundary.request (bio, path: "/bios/view", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Keeping.ViewBio:own-bio#2

Authored path: `Bios.Keeping.ViewBio`.
- Covered by [Bios](../design/compositions/Bios.md), line 15.
- Covered by [Bios](../design/compositions/Bios.md), line 40.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Keeping.ViewBio
where
  earlier, RequestBoundary.request (bio, path: "/bios/view", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  Drafting._get (draft: bio) has (name)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), name, overrides: former "the font and palette overrides of (bio)" with (bio), requestId)
```

### Bios.Styling.ChooseFont

Authored path: `Bios.Styling.ChooseFont`.
- Covered by [Bios](../design/compositions/Bios.md), line 83.
- Covered by [Bios](../design/compositions/Bios.md), line 92.

```reaction
when RequestBoundary.request (bio, font, path: "/bios/look/font", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Styling.ChooseFont:not-own-bio#2

Authored path: `Bios.Styling.ChooseFont`.
- Covered by [Bios](../design/compositions/Bios.md), line 83.
- Covered by [Bios](../design/compositions/Bios.md), line 92.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ChooseFont
where
  earlier, RequestBoundary.request (bio, font, path: "/bios/look/font", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Styling.ChooseFont:own-bio#2

Authored path: `Bios.Styling.ChooseFont`.
- Covered by [Bios](../design/compositions/Bios.md), line 83.
- Covered by [Bios](../design/compositions/Bios.md), line 92.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ChooseFont
where
  earlier, RequestBoundary.request (bio, font, path: "/bios/look/font", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Templating.setFont (font, item: bio)
```

### Bios.Styling.ChooseFont:own-bio#3

Authored path: `Bios.Styling.ChooseFont`.
- Covered by [Bios](../design/compositions/Bios.md), line 83.
- Covered by [Bios](../design/compositions/Bios.md), line 92.

```reaction
when Templating.setFont (font, item: bio), asked by Bios.Styling.ChooseFont:own-bio#2
where
  earlier, RequestBoundary.request (bio, font, path: "/bios/look/font", requestId, session)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Styling.ChoosePalette

Authored path: `Bios.Styling.ChoosePalette`.
- Covered by [Bios](../design/compositions/Bios.md), line 84.
- Covered by [Bios](../design/compositions/Bios.md), line 93.

```reaction
when RequestBoundary.request (bio, palette, path: "/bios/look/palette", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Styling.ChoosePalette:not-own-bio#2

Authored path: `Bios.Styling.ChoosePalette`.
- Covered by [Bios](../design/compositions/Bios.md), line 84.
- Covered by [Bios](../design/compositions/Bios.md), line 93.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ChoosePalette
where
  earlier, RequestBoundary.request (bio, palette, path: "/bios/look/palette", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Styling.ChoosePalette:own-bio#2

Authored path: `Bios.Styling.ChoosePalette`.
- Covered by [Bios](../design/compositions/Bios.md), line 84.
- Covered by [Bios](../design/compositions/Bios.md), line 93.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ChoosePalette
where
  earlier, RequestBoundary.request (bio, palette, path: "/bios/look/palette", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Templating.setPalette (item: bio, palette)
```

### Bios.Styling.ChoosePalette:own-bio#3

Authored path: `Bios.Styling.ChoosePalette`.
- Covered by [Bios](../design/compositions/Bios.md), line 84.
- Covered by [Bios](../design/compositions/Bios.md), line 93.

```reaction
when Templating.setPalette (item: bio, palette), asked by Bios.Styling.ChoosePalette:own-bio#2
where
  earlier, RequestBoundary.request (bio, palette, path: "/bios/look/palette", requestId, session)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Styling.ChooseTemplate

Authored path: `Bios.Styling.ChooseTemplate`.
- Covered by [Bios](../design/compositions/Bios.md), line 82.
- Covered by [Bios](../design/compositions/Bios.md), line 91.

```reaction
when RequestBoundary.request (bio, path: "/bios/look/template", requestId, session, template)
then
  Sessioning.use (session)
```

### Bios.Styling.ChooseTemplate:not-own-bio#2

Authored path: `Bios.Styling.ChooseTemplate`.
- Covered by [Bios](../design/compositions/Bios.md), line 82.
- Covered by [Bios](../design/compositions/Bios.md), line 91.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ChooseTemplate
where
  earlier, RequestBoundary.request (bio, path: "/bios/look/template", requestId, session, template)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Styling.ChooseTemplate:own-bio#2

Authored path: `Bios.Styling.ChooseTemplate`.
- Covered by [Bios](../design/compositions/Bios.md), line 82.
- Covered by [Bios](../design/compositions/Bios.md), line 91.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ChooseTemplate
where
  earlier, RequestBoundary.request (bio, path: "/bios/look/template", requestId, session, template)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Templating.apply (item: bio, template)
```

### Bios.Styling.ChooseTemplate:own-bio#3

Authored path: `Bios.Styling.ChooseTemplate`.
- Covered by [Bios](../design/compositions/Bios.md), line 82.
- Covered by [Bios](../design/compositions/Bios.md), line 91.

```reaction
when Templating.apply (item: bio, template), asked by Bios.Styling.ChooseTemplate:own-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/look/template", requestId, session, template)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Styling.ResetLook

Authored path: `Bios.Styling.ResetLook`.
- Covered by [Bios](../design/compositions/Bios.md), line 87.
- Covered by [Bios](../design/compositions/Bios.md), line 94.

```reaction
when RequestBoundary.request (bio, path: "/bios/look/reset", requestId, session)
then
  Sessioning.use (session)
```

### Bios.Styling.ResetLook:not-own-bio#2

Authored path: `Bios.Styling.ResetLook`.
- Covered by [Bios](../design/compositions/Bios.md), line 87.
- Covered by [Bios](../design/compositions/Bios.md), line 94.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ResetLook
where
  earlier, RequestBoundary.request (bio, path: "/bios/look/reset", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Styling.ResetLook:own-bio#2

Authored path: `Bios.Styling.ResetLook`.
- Covered by [Bios](../design/compositions/Bios.md), line 87.
- Covered by [Bios](../design/compositions/Bios.md), line 94.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Styling.ResetLook
where
  earlier, RequestBoundary.request (bio, path: "/bios/look/reset", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Templating.reset (item: bio)
```

### Bios.Styling.ResetLook:own-bio#3

Authored path: `Bios.Styling.ResetLook`.
- Covered by [Bios](../design/compositions/Bios.md), line 87.
- Covered by [Bios](../design/compositions/Bios.md), line 94.

```reaction
when Templating.reset (item: bio), asked by Bios.Styling.ResetLook:own-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/look/reset", requestId, session)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Tagging.AddTag

Authored path: `Bios.Tagging.AddTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 58.
- Covered by [Bios](../design/compositions/Bios.md), line 75.

```reaction
when RequestBoundary.request (bio, path: "/bios/tags/add", requestId, session, tag)
then
  Sessioning.use (session)
```

### Bios.Tagging.AddTag:not-own-bio#2

Authored path: `Bios.Tagging.AddTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 58.
- Covered by [Bios](../design/compositions/Bios.md), line 75.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.AddTag
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/add", requestId, session, tag)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Tagging.AddTag:own-bio#2

Authored path: `Bios.Tagging.AddTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 58.
- Covered by [Bios](../design/compositions/Bios.md), line 75.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.AddTag
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/add", requestId, session, tag)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  Synonymizing._canonical (item: tag) has (canonical: main)
then
  Tagging.add (item: bio, tag: main)
```

### Bios.Tagging.AddTag:own-bio#3

Authored path: `Bios.Tagging.AddTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 58.
- Covered by [Bios](../design/compositions/Bios.md), line 75.

```reaction
when Tagging.add (item: bio, tag: main), asked by Bios.Tagging.AddTag:own-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/add", requestId, session, tag)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Tagging.RemoveTag

Authored path: `Bios.Tagging.RemoveTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 59.
- Covered by [Bios](../design/compositions/Bios.md), line 76.

```reaction
when RequestBoundary.request (bio, path: "/bios/tags/remove", requestId, session, tag)
then
  Sessioning.use (session)
```

### Bios.Tagging.RemoveTag:not-own-bio#2

Authored path: `Bios.Tagging.RemoveTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 59.
- Covered by [Bios](../design/compositions/Bios.md), line 76.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.RemoveTag
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/remove", requestId, session, tag)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Tagging.RemoveTag:own-bio#2

Authored path: `Bios.Tagging.RemoveTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 59.
- Covered by [Bios](../design/compositions/Bios.md), line 76.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.RemoveTag
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/remove", requestId, session, tag)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  Synonymizing._canonical (item: tag) has (canonical: main)
then
  Tagging.remove (item: bio, tag: main)
```

### Bios.Tagging.RemoveTag:own-bio#3

Authored path: `Bios.Tagging.RemoveTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 59.
- Covered by [Bios](../design/compositions/Bios.md), line 76.

```reaction
when Tagging.remove (item: bio, tag: main), asked by Bios.Tagging.RemoveTag:own-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/remove", requestId, session, tag)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Tagging.SetFavoriteTag

Authored path: `Bios.Tagging.SetFavoriteTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 60.
- Covered by [Bios](../design/compositions/Bios.md), line 68.
- Covered by [Bios](../design/compositions/Bios.md), line 77.

```reaction
when RequestBoundary.request (bio, favorite, path: "/bios/tags/favorite", requestId, session, tag)
then
  Sessioning.use (session)
```

### Bios.Tagging.SetFavoriteTag:not-own-bio#2

Authored path: `Bios.Tagging.SetFavoriteTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 60.
- Covered by [Bios](../design/compositions/Bios.md), line 68.
- Covered by [Bios](../design/compositions/Bios.md), line 77.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.SetFavoriteTag
where
  earlier, RequestBoundary.request (bio, favorite, path: "/bios/tags/favorite", requestId, session, tag)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Bios.Tagging.SetFavoriteTag:own-bio#2

Authored path: `Bios.Tagging.SetFavoriteTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 60.
- Covered by [Bios](../design/compositions/Bios.md), line 68.
- Covered by [Bios](../design/compositions/Bios.md), line 77.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.SetFavoriteTag
where
  earlier, RequestBoundary.request (bio, favorite, path: "/bios/tags/favorite", requestId, session, tag)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  Synonymizing._canonical (item: tag) has (canonical: main)
then
  Tagging.setFavorite (favorite, item: bio, tag: main)
```

### Bios.Tagging.SetFavoriteTag:own-bio#3

Authored path: `Bios.Tagging.SetFavoriteTag`.
- Covered by [Bios](../design/compositions/Bios.md), line 60.
- Covered by [Bios](../design/compositions/Bios.md), line 68.
- Covered by [Bios](../design/compositions/Bios.md), line 77.

```reaction
when Tagging.setFavorite (favorite, item: bio, tag: main), asked by Bios.Tagging.SetFavoriteTag:own-bio#2
where
  earlier, RequestBoundary.request (bio, favorite, path: "/bios/tags/favorite", requestId, session, tag)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Tagging.SetTagPicture

Authored path: `Bios.Tagging.SetTagPicture`.
- Covered by [Bios](../design/compositions/Bios.md), line 64.
- Covered by [Bios](../design/compositions/Bios.md), line 78.

```reaction
when RequestBoundary.request (bio, path: "/bios/tags/picture", requestId, session, tag, title)
then
  Sessioning.use (session)
```

### Bios.Tagging.SetTagPicture:attached-catalog-tag#2

Authored path: `Bios.Tagging.SetTagPicture`.
- Covered by [Bios](../design/compositions/Bios.md), line 64.
- Covered by [Bios](../design/compositions/Bios.md), line 78.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.SetTagPicture
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/picture", requestId, session, tag, title)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  view "the imported tag (tag) stands for on (bio)" with (bio, tag) has (main)
then
  FandomCataloging.lookUpPicture (target: main, title)
```

### Bios.Tagging.SetTagPicture:attached-catalog-tag#3

Authored path: `Bios.Tagging.SetTagPicture`.
- Covered by [Bios](../design/compositions/Bios.md), line 64.
- Covered by [Bios](../design/compositions/Bios.md), line 78.

```reaction
when FandomCataloging.lookUpPicture (target: main, title, artwork), asked by Bios.Tagging.SetTagPicture:attached-catalog-tag#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/picture", requestId, session, tag, title)
then
  Tagging.setArtwork (artwork, item: bio, tag: main)
```

### Bios.Tagging.SetTagPicture:attached-catalog-tag#4

Authored path: `Bios.Tagging.SetTagPicture`.
- Covered by [Bios](../design/compositions/Bios.md), line 64.
- Covered by [Bios](../design/compositions/Bios.md), line 78.

```reaction
when Tagging.setArtwork (artwork, item: bio, tag: main), asked by Bios.Tagging.SetTagPicture:attached-catalog-tag#3
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/picture", requestId, session, tag, title)
then
  RequestBoundary.respond (bio, card: former "the card of (bio)" with (bio), requestId)
```

### Bios.Tagging.SetTagPicture:ineligible-tag#2

Authored path: `Bios.Tagging.SetTagPicture`.
- Covered by [Bios](../design/compositions/Bios.md), line 64.
- Covered by [Bios](../design/compositions/Bios.md), line 78.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.SetTagPicture
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/picture", requestId, session, tag, title)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  no view "the imported tag (tag) stands for on (bio)" with (bio, tag)
then
  RequestBoundary.respond (error: "ARTWORK_TAG_UNAVAILABLE", requestId)
```

### Bios.Tagging.SetTagPicture:not-own-bio#2

Authored path: `Bios.Tagging.SetTagPicture`.
- Covered by [Bios](../design/compositions/Bios.md), line 64.
- Covered by [Bios](../design/compositions/Bios.md), line 78.

```reaction
when Sessioning.use (session, subject: user), asked by Bios.Tagging.SetTagPicture
where
  earlier, RequestBoundary.request (bio, path: "/bios/tags/picture", requestId, session, tag, title)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Contacts.Set

Authored path: `Contacts.Set`.
- Covered by [Contact details](../design/compositions/Contacts.md), line 4.
- Covered by [Contact details](../design/compositions/Contacts.md), line 11.

```reaction
when RequestBoundary.request (discord, links, path: "/contacts/set", requestId, session)
then
  Sessioning.use (session)
```

### Contacts.Set#2

Authored path: `Contacts.Set`.
- Covered by [Contact details](../design/compositions/Contacts.md), line 4.
- Covered by [Contact details](../design/compositions/Contacts.md), line 11.

```reaction
when Sessioning.use (session, subject: owner), asked by Contacts.Set
where
  earlier, RequestBoundary.request (discord, links, path: "/contacts/set", requestId, session)
then
  Contacting.set (discord, links, owner)
```

### Contacts.Set#3

Authored path: `Contacts.Set`.
- Covered by [Contact details](../design/compositions/Contacts.md), line 4.
- Covered by [Contact details](../design/compositions/Contacts.md), line 11.

```reaction
when Contacting.set (discord, links, owner), asked by Contacts.Set#2
where
  earlier, RequestBoundary.request (discord, links, path: "/contacts/set", requestId, session)
then
  RequestBoundary.respond (contacts: former "the contact details of (owner)" with (owner), requestId)
```

### Contacts.View

Authored path: `Contacts.View`.
- Covered by [Contact details](../design/compositions/Contacts.md), line 3.
- Covered by [Contact details](../design/compositions/Contacts.md), line 10.

```reaction
when RequestBoundary.request (path: "/contacts/view", requestId, session)
then
  Sessioning.use (session)
```

### Contacts.View#2

Authored path: `Contacts.View`.
- Covered by [Contact details](../design/compositions/Contacts.md), line 3.
- Covered by [Contact details](../design/compositions/Contacts.md), line 10.

```reaction
when Sessioning.use (session, subject: owner), asked by Contacts.View
where
  earlier, RequestBoundary.request (path: "/contacts/view", requestId, session)
then
  RequestBoundary.respond (contacts: former "the contact details of (owner)" with (owner), requestId)
```

### DeliverFaultToAsker

```reaction
when any action is faulted, not asked by DeliverFaultToAsker
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respondFramework (error: "INTERNAL_ERROR", requestId)
```

### DeliverRefusalToAsker

```reaction
when any action is refused (message), except RequestBoundary
where
  earlier, RequestBoundary.request (requestId)
then
  RequestBoundary.respond (error: message, requestId)
```

### Discovery.Searching.Search

Authored path: `Discovery.Searching.Search`.
- Covered by [Discovery](../design/compositions/Discovery.md), line 3.
- Covered by [Discovery](../design/compositions/Discovery.md), line 10.

```reaction
when RequestBoundary.request (path: "/search", requestId, session, tags)
then
  Sessioning.use (session)
```

### Discovery.Searching.Search#2

Authored path: `Discovery.Searching.Search`.
- Covered by [Discovery](../design/compositions/Discovery.md), line 3.
- Covered by [Discovery](../design/compositions/Discovery.md), line 10.

```reaction
when Sessioning.use (session, subject: viewer), asked by Discovery.Searching.Search
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (path: "/search", requestId, session, tags)
  wanted is searchedTags (tags)
then
  RequestBoundary.respond (people: former "the people open to new friends matching (tags) for (viewer)" with (tags: wanted, viewer), requestId)
```

### Fandoms.Catalog.Add

Authored path: `Fandoms.Catalog.Add`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 5.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 24.

```reaction
when RequestBoundary.request (id, path: "/fandoms/add", requestId, session)
then
  Sessioning.use (session)
```

### Fandoms.Catalog.Add#2

Authored path: `Fandoms.Catalog.Add`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 5.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 24.

```reaction
when Sessioning.use (session), asked by Fandoms.Catalog.Add
where
  earlier, RequestBoundary.request (id, path: "/fandoms/add", requestId, session)
then
  FandomCataloging.lookUp (id)
```

### Fandoms.Catalog.Add#3

Authored path: `Fandoms.Catalog.Add`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 5.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 24.

```reaction
when FandomCataloging.lookUp (id, aliases, name, picture, qualifier, source), asked by Fandoms.Catalog.Add#2
then
  Tagging.defineSourced (aliases, name, picture, qualifier, source)
```

### Fandoms.Catalog.Add#4

Authored path: `Fandoms.Catalog.Add`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 5.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 24.

```reaction
when Tagging.defineSourced (aliases, name, picture, qualifier, source, result.name: savedName, result.picture: savedPicture, tag), asked by Fandoms.Catalog.Add#3
where
  earlier, RequestBoundary.request (id, path: "/fandoms/add", requestId, session)
then
  RequestBoundary.respond (picture: savedPicture, requestId, tag: (main: tag, mainName: savedName, name: savedName, tag))
```

### Fandoms.Catalog.Request

Authored path: `Fandoms.Catalog.Request`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 19.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 25.

```reaction
when RequestBoundary.request (name, path: "/fandoms/request", requestId, session)
then
  Sessioning.use (session)
```

### Fandoms.Catalog.Request#2

Authored path: `Fandoms.Catalog.Request`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 19.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 25.

```reaction
when Sessioning.use (session), asked by Fandoms.Catalog.Request
where
  earlier, RequestBoundary.request (name, path: "/fandoms/request", requestId, session)
then
  FandomCataloging.request (name)
```

### Fandoms.Catalog.Request#3

Authored path: `Fandoms.Catalog.Request`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 19.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 25.

```reaction
when FandomCataloging.request (name, requested), asked by Fandoms.Catalog.Request#2
where
  earlier, RequestBoundary.request (name, path: "/fandoms/request", requestId, session)
then
  RequestBoundary.respond (requestId, requested)
```

### Fandoms.Catalog.Search

Authored path: `Fandoms.Catalog.Search`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 3.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 22.

```reaction
when RequestBoundary.request (path: "/fandoms/search", requestId, session, text)
then
  Sessioning.use (session)
```

### Fandoms.Catalog.Search#2

Authored path: `Fandoms.Catalog.Search`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 3.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 22.

```reaction
when Sessioning.use (session), asked by Fandoms.Catalog.Search
where
  earlier, RequestBoundary.request (path: "/fandoms/search", requestId, session, text)
then
  FandomCataloging.search (text)
```

### Fandoms.Catalog.Search#3

Authored path: `Fandoms.Catalog.Search`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 3.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 22.

```reaction
when FandomCataloging.search (text, candidates), asked by Fandoms.Catalog.Search#2
where
  earlier, RequestBoundary.request (path: "/fandoms/search", requestId, session, text)
then
  RequestBoundary.respond (candidates, requestId)
```

### Fandoms.Catalog.SearchPictures

Authored path: `Fandoms.Catalog.SearchPictures`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 10.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 23.

```reaction
when RequestBoundary.request (path: "/fandoms/pictures/search", requestId, session, text)
then
  Sessioning.use (session)
```

### Fandoms.Catalog.SearchPictures#2

Authored path: `Fandoms.Catalog.SearchPictures`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 10.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 23.

```reaction
when Sessioning.use (session), asked by Fandoms.Catalog.SearchPictures
where
  earlier, RequestBoundary.request (path: "/fandoms/pictures/search", requestId, session, text)
then
  FandomCataloging.searchPictures (text)
```

### Fandoms.Catalog.SearchPictures#3

Authored path: `Fandoms.Catalog.SearchPictures`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 10.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 23.

```reaction
when FandomCataloging.searchPictures (text, pictures), asked by Fandoms.Catalog.SearchPictures#2
where
  earlier, RequestBoundary.request (path: "/fandoms/pictures/search", requestId, session, text)
then
  RequestBoundary.respond (pictures, requestId)
```

### Fandoms.Characters.AddCharacter

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when RequestBoundary.request (fandomTag, id, path: "/characters/add", requestId, session)
then
  Sessioning.use (session)
```

### Fandoms.Characters.AddCharacter:catalog-character#2

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when Sessioning.use (session), asked by Fandoms.Characters.AddCharacter
where
  earlier, RequestBoundary.request (fandomTag, id, path: "/characters/add", requestId, session)
  view "(tag) is blank or a fandom tag" with (tag: fandomTag)
then
  FandomCataloging.lookUpCharacter (id)
```

### Fandoms.Characters.AddCharacter:catalog-character#3

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when FandomCataloging.lookUpCharacter (id, aliases, name, qualifier, source), asked by Fandoms.Characters.AddCharacter:catalog-character#2
where
  earlier, RequestBoundary.request (fandomTag, id, path: "/characters/add", requestId, session)
then
  Tagging.defineCharacter (aliases, name, parent: fandomTag, qualifier, source)
```

### Fandoms.Characters.AddCharacter:catalog-character#4

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when Tagging.defineCharacter (aliases, name, parent: fandomTag, qualifier, source, parents, tag), asked by Fandoms.Characters.AddCharacter:catalog-character#3
then
  Grouping.ensureParents (item: tag, parents)
```

### Fandoms.Characters.AddCharacter:catalog-character#5

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when Grouping.ensureParents (item: tag, parents), asked by Fandoms.Characters.AddCharacter:catalog-character#4
then
  Tagging.publishCharacter (tag)
```

### Fandoms.Characters.AddCharacter:catalog-character#6

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when Tagging.publishCharacter (tag, name: savedName, parent: savedParent), asked by Fandoms.Characters.AddCharacter:catalog-character#5
where
  earlier, RequestBoundary.request (fandomTag, id, path: "/characters/add", requestId, session)
then
  RequestBoundary.respond (fandomTag: savedParent, requestId, tag: (main: tag, mainName: savedName, name: savedName, tag))
```

### Fandoms.Characters.AddCharacter:invalid-fandom#2

Authored path: `Fandoms.Characters.AddCharacter`.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 13.
- Covered by [Fandoms](../design/compositions/Fandoms.md), line 26.

```reaction
when Sessioning.use (session), asked by Fandoms.Characters.AddCharacter
where
  earlier, RequestBoundary.request (fandomTag, id, path: "/characters/add", requestId, session)
  no view "(tag) is blank or a fandom tag" with (tag: fandomTag)
then
  RequestBoundary.respond (error: "CHARACTER_FANDOM_NOT_FOUND", requestId)
```

### Matching.CheckUpdates

Authored path: `Matching.CheckUpdates`.
- Covered by [Matching](../design/compositions/Matching.md), line 25.
- Covered by [Matching](../design/compositions/Matching.md), line 66.

```reaction
when RequestBoundary.request (path: "/match/updates", requestId, session)
then
  Sessioning.use (session)
```

### Matching.CheckUpdates#2

Authored path: `Matching.CheckUpdates`.
- Covered by [Matching](../design/compositions/Matching.md), line 25.
- Covered by [Matching](../design/compositions/Matching.md), line 66.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.CheckUpdates
where
  earlier, RequestBoundary.request (path: "/match/updates", requestId, session)
then
  RequestBoundary.respond (matches: former "the available match notices for (viewer)" with (viewer), requestId)
```

### Matching.Choose

Authored path: `Matching.Choose`.
- Covered by [Matching](../design/compositions/Matching.md), line 22.
- Covered by [Matching](../design/compositions/Matching.md), line 29.

```reaction
when RequestBoundary.request (bio, handle, interested, path: "/match/choose", requestId, session)
then
  Sessioning.use (session)
```

### Matching.Choose:available#2

Authored path: `Matching.Choose`.
- Covered by [Matching](../design/compositions/Matching.md), line 22.
- Covered by [Matching](../design/compositions/Matching.md), line 29.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.Choose
at the flow's settlement frontier
where
  view "(viewer) has a displayed bio open to new friends" with (viewer)
  earlier, RequestBoundary.request (bio, handle, interested, path: "/match/choose", requestId, session)
  view "the available match card at (handle) for (viewer) with (bio)" with (bio, handle, viewer) has (other)
then
  Matching.choose (interested, other, user: viewer)
```

### Matching.Choose:available#3

Authored path: `Matching.Choose`.
- Covered by [Matching](../design/compositions/Matching.md), line 22.
- Covered by [Matching](../design/compositions/Matching.md), line 29.

```reaction
when Matching.choose (interested, other, user: viewer, choice), asked by Matching.Choose:available#2
where
  earlier, RequestBoundary.request (bio, handle, interested, path: "/match/choose", requestId, session)
then
  RequestBoundary.respond (choice, requestId, saved: true)
```

### Matching.Choose:unavailable#2

Authored path: `Matching.Choose`.
- Covered by [Matching](../design/compositions/Matching.md), line 22.
- Covered by [Matching](../design/compositions/Matching.md), line 29.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.Choose
at the flow's settlement frontier
where
  view "(viewer) has a displayed bio open to new friends" with (viewer)
  earlier, RequestBoundary.request (bio, handle, interested, path: "/match/choose", requestId, session)
  no view "the available match card at (handle) for (viewer) with (bio)" with (bio, handle, viewer)
then
  RequestBoundary.respond (error: "MATCH_CARD_UNAVAILABLE", requestId)
```

### Matching.Choose:viewer-not-open#2

Authored path: `Matching.Choose`.
- Covered by [Matching](../design/compositions/Matching.md), line 22.
- Covered by [Matching](../design/compositions/Matching.md), line 29.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.Choose
at the flow's settlement frontier
where
  no view "(viewer) has a displayed bio open to new friends" with (viewer)
  earlier, RequestBoundary.request (bio, handle, interested, path: "/match/choose", requestId, session)
then
  RequestBoundary.respond (error: "MATCHING_CLOSED", requestId)
```

### Matching.MarkSeen

Authored path: `Matching.MarkSeen`.
- Covered by [Matching](../design/compositions/Matching.md), line 26.
- Covered by [Matching](../design/compositions/Matching.md), line 67.

```reaction
when RequestBoundary.request (match, notice, path: "/match/seen", requestId, session)
then
  Sessioning.use (session)
```

### Matching.MarkSeen#2

Authored path: `Matching.MarkSeen`.
- Covered by [Matching](../design/compositions/Matching.md), line 26.
- Covered by [Matching](../design/compositions/Matching.md), line 67.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.MarkSeen
where
  earlier, RequestBoundary.request (match, notice, path: "/match/seen", requestId, session)
then
  Matching.markSeen (notice, other: match, user: viewer)
```

### Matching.MarkSeen#3

Authored path: `Matching.MarkSeen`.
- Covered by [Matching](../design/compositions/Matching.md), line 26.
- Covered by [Matching](../design/compositions/Matching.md), line 67.

```reaction
when Matching.markSeen (notice, other: match, user: viewer), asked by Matching.MarkSeen#2
where
  earlier, RequestBoundary.request (match, notice, path: "/match/seen", requestId, session)
then
  RequestBoundary.respond (requestId, saved: true)
```

### Matching.Screen

Authored path: `Matching.Screen`.
- Covered by [Matching](../design/compositions/Matching.md), line 3.
- Covered by [Matching](../design/compositions/Matching.md), line 21.

```reaction
when RequestBoundary.request (path: "/match/screen", requestId, session)
then
  Sessioning.use (session)
```

### Matching.Screen#2

Authored path: `Matching.Screen`.
- Covered by [Matching](../design/compositions/Matching.md), line 3.
- Covered by [Matching](../design/compositions/Matching.md), line 21.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.Screen
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (path: "/match/screen", requestId, session)
then
  RequestBoundary.respond (candidates: former "the unreviewed cards for (viewer)" with (viewer), matches: former "the mutual matches with available cards for (viewer)" with (viewer), requestId)
```

### Matching.UndoChoice

Authored path: `Matching.UndoChoice`.
- Covered by [Matching](../design/compositions/Matching.md), line 24.
- Covered by [Matching](../design/compositions/Matching.md), line 37.

```reaction
when RequestBoundary.request (choice, path: "/match/undo-choice", requestId, session)
then
  Sessioning.use (session)
```

### Matching.UndoChoice#2

Authored path: `Matching.UndoChoice`.
- Covered by [Matching](../design/compositions/Matching.md), line 24.
- Covered by [Matching](../design/compositions/Matching.md), line 37.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.UndoChoice
where
  earlier, RequestBoundary.request (choice, path: "/match/undo-choice", requestId, session)
then
  Matching.undoChoice (choice, user: viewer)
```

### Matching.UndoChoice#3

Authored path: `Matching.UndoChoice`.
- Covered by [Matching](../design/compositions/Matching.md), line 24.
- Covered by [Matching](../design/compositions/Matching.md), line 37.

```reaction
when Matching.undoChoice (choice, user: viewer), asked by Matching.UndoChoice#2
where
  earlier, RequestBoundary.request (choice, path: "/match/undo-choice", requestId, session)
then
  RequestBoundary.respond (requestId, saved: true)
```

### Matching.UndoPass

Authored path: `Matching.UndoPass`.
- Covered by [Matching](../design/compositions/Matching.md), line 23.
- Covered by [Matching](../design/compositions/Matching.md), line 45.

```reaction
when RequestBoundary.request (bio, handle, path: "/match/undo", requestId, session)
then
  Sessioning.use (session)
```

### Matching.UndoPass:available#2

Authored path: `Matching.UndoPass`.
- Covered by [Matching](../design/compositions/Matching.md), line 23.
- Covered by [Matching](../design/compositions/Matching.md), line 45.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.UndoPass
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (bio, handle, path: "/match/undo", requestId, session)
  view "the available match card at (handle) for (viewer) with (bio)" with (bio, handle, viewer) has (other)
then
  Matching.undoPass (other, user: viewer)
```

### Matching.UndoPass:available#3

Authored path: `Matching.UndoPass`.
- Covered by [Matching](../design/compositions/Matching.md), line 23.
- Covered by [Matching](../design/compositions/Matching.md), line 45.

```reaction
when Matching.undoPass (other, user: viewer), asked by Matching.UndoPass:available#2
where
  earlier, RequestBoundary.request (bio, handle, path: "/match/undo", requestId, session)
then
  RequestBoundary.respond (requestId, saved: true)
```

### Matching.UndoPass:unavailable#2

Authored path: `Matching.UndoPass`.
- Covered by [Matching](../design/compositions/Matching.md), line 23.
- Covered by [Matching](../design/compositions/Matching.md), line 45.

```reaction
when Sessioning.use (session, subject: viewer), asked by Matching.UndoPass
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (bio, handle, path: "/match/undo", requestId, session)
  no view "the available match card at (handle) for (viewer) with (bio)" with (bio, handle, viewer)
then
  RequestBoundary.respond (error: "MATCH_CARD_UNAVAILABLE", requestId)
```

### Pairings.Tags.Add

Authored path: `Pairings.Tags.Add`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 9.
- Covered by [Pairings](../design/compositions/Pairings.md), line 23.

```reaction
when RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
where
  view "the pairing and parents for (characters)" with (characters)
then
  Sessioning.use (session)
```

### Pairings.Tags.Add#2

Authored path: `Pairings.Tags.Add`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 9.
- Covered by [Pairings](../design/compositions/Pairings.md), line 23.

```reaction
when Sessioning.use (session), asked by Pairings.Tags.Add
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
  view "the pairing and parents for (characters)" with (characters) has (first, name, second)
  whether view "the tag called (name) directly under (first) and (second)" with (first, name, second) has (tag: existing)
  (parents, tag: proposed) is pairingTagSource (existing, first, second)
then
  Grouping.ensureParents (item: proposed, parents)
```

### Pairings.Tags.Add:create-pairing#3

Authored path: `Pairings.Tags.Add`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 9.
- Covered by [Pairings](../design/compositions/Pairings.md), line 23.

```reaction
when Grouping.ensureParents (item: proposed, parents), asked by Pairings.Tags.Add#2
where
  earlier, RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
  view "the pairing and parents for (characters)" with (characters) has (aliases, first, name, second)
  no view "the tag called (name) directly under (first) and (second)" with (first, name, second)
  (source) is pairingTagSource (existing: null, first, second)
then
  Tagging.defineSourced (aliases, name, qualifier: "Pairing", source)
```

### Pairings.Tags.Add:create-pairing#4

Authored path: `Pairings.Tags.Add`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 9.
- Covered by [Pairings](../design/compositions/Pairings.md), line 23.

```reaction
when Tagging.defineSourced (aliases, name, qualifier: "Pairing", source, result.name: savedName, tag), asked by Pairings.Tags.Add:create-pairing#3
where
  earlier, RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
then
  RequestBoundary.respond (requestId, tag: (main: tag, mainName: savedName, name: savedName, tag))
```

### Pairings.Tags.Add:reuse-pairing#3

Authored path: `Pairings.Tags.Add`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 9.
- Covered by [Pairings](../design/compositions/Pairings.md), line 23.

```reaction
when Grouping.ensureParents (item: proposed, parents), asked by Pairings.Tags.Add#2
where
  earlier, RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
  view "the pairing and parents for (characters)" with (characters) has (first, name, second)
  view "the tag called (name) directly under (first) and (second)" with (first, name, second) has (tag: existing)
then
  RequestBoundary.respond (requestId, tag: (main: existing, mainName: name, name, tag: existing))
```

### Pairings.Tags.Suggest

Authored path: `Pairings.Tags.Suggest`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 3.
- Covered by [Pairings](../design/compositions/Pairings.md), line 22.

```reaction
when RequestBoundary.request (path: "/pairings/suggest", requestId, session, text)
then
  Sessioning.use (session)
```

### Pairings.Tags.Suggest#2

Authored path: `Pairings.Tags.Suggest`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 3.
- Covered by [Pairings](../design/compositions/Pairings.md), line 22.

```reaction
when Sessioning.use (session), asked by Pairings.Tags.Suggest
at the flow's settlement frontier
where
  earlier, RequestBoundary.request (path: "/pairings/suggest", requestId, session, text)
  (curatedNames, names) is pairingLookupNames (text)
  Tagging._characters (curatedNames, names) has (matches)
  candidates is pairingChoices (matches, text)
then
  RequestBoundary.respond (candidates, requestId)
```

### Pairings.Tags.UnknownPairing

Authored path: `Pairings.Tags.UnknownPairing`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 18.
- Covered by [Pairings](../design/compositions/Pairings.md), line 24.

```reaction
when RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
where
  no view "the pairing and parents for (characters)" with (characters)
then
  Sessioning.use (session)
```

### Pairings.Tags.UnknownPairing#2

Authored path: `Pairings.Tags.UnknownPairing`.
- Covered by [Pairings](../design/compositions/Pairings.md), line 18.
- Covered by [Pairings](../design/compositions/Pairings.md), line 24.

```reaction
when Sessioning.use (session), asked by Pairings.Tags.UnknownPairing
where
  earlier, RequestBoundary.request (characters, path: "/pairings/add", requestId, session)
then
  RequestBoundary.respond (error: "PAIRING_NOT_FOUND", requestId)
```

### Pictures.DiscardedBioLosesPictures

Authored path: `Pictures.DiscardedBioLosesPictures`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 32.

```reaction
when Drafting.discard (draft: bio)
then
  Illustrating.clear (item: bio)
```

### Pictures.LatePictureNeedsBio

Authored path: `Pictures.LatePictureNeedsBio`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 33.

```reaction
when Illustrating.set (item: bio)
where
  no Drafting._owner (draft: bio)
then
  Illustrating.clear (item: bio)
```

### Pictures.LatePictureNeedsStar

Authored path: `Pictures.LatePictureNeedsStar`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 34.

```reaction
when Illustrating.set (item: bio, tag)
where
  no Tagging._cardTagsOf (item: bio) has (favorite: true, tag)
then
  Illustrating.remove (item: bio, tag)
```

### Pictures.Remove

Authored path: `Pictures.Remove`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 13.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 29.

```reaction
when RequestBoundary.request (bio, path: "/bios/pictures/remove", requestId, session, tag)
then
  Sessioning.use (session)
```

### Pictures.Remove:not-own-bio#2

Authored path: `Pictures.Remove`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 13.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 29.

```reaction
when Sessioning.use (session, subject: user), asked by Pictures.Remove
where
  earlier, RequestBoundary.request (bio, path: "/bios/pictures/remove", requestId, session, tag)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Pictures.Remove:own-bio#2

Authored path: `Pictures.Remove`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 13.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 29.

```reaction
when Sessioning.use (session, subject: user), asked by Pictures.Remove
where
  earlier, RequestBoundary.request (bio, path: "/bios/pictures/remove", requestId, session, tag)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Illustrating.remove (item: bio, tag)
```

### Pictures.Remove:own-bio#3

Authored path: `Pictures.Remove`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 13.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 29.

```reaction
when Illustrating.remove (item: bio, tag), asked by Pictures.Remove:own-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/bios/pictures/remove", requestId, session, tag)
then
  RequestBoundary.respond (bio, requestId)
```

### Pictures.RemovedTagLosesPicture

Authored path: `Pictures.RemovedTagLosesPicture`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 31.

```reaction
when Tagging.remove (item: bio, tag)
then
  Illustrating.remove (item: bio, tag)
```

### Pictures.Set

Authored path: `Pictures.Set`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 4.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 12.

```reaction
when RequestBoundary.request (bio, credit, data, path: "/bios/pictures/set", requestId, session, tag)
then
  Sessioning.use (session)
```

### Pictures.Set:not-own-bio#2

Authored path: `Pictures.Set`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 4.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 12.

```reaction
when Sessioning.use (session, subject: user), asked by Pictures.Set
where
  earlier, RequestBoundary.request (bio, credit, data, path: "/bios/pictures/set", requestId, session, tag)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Pictures.Set:not-starred#2

Authored path: `Pictures.Set`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 4.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 12.

```reaction
when Sessioning.use (session, subject: user), asked by Pictures.Set
where
  earlier, RequestBoundary.request (bio, credit, data, path: "/bios/pictures/set", requestId, session, tag)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  no Tagging._cardTagsOf (item: bio) has (favorite: true, tag)
then
  RequestBoundary.respond (error: "PICTURE_REQUIRES_STAR", requestId)
```

### Pictures.Set:own-starred-tag#2

Authored path: `Pictures.Set`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 4.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 12.

```reaction
when Sessioning.use (session, subject: user), asked by Pictures.Set
where
  earlier, RequestBoundary.request (bio, credit, data, path: "/bios/pictures/set", requestId, session, tag)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
  Tagging._cardTagsOf (item: bio) has (favorite: true, tag)
then
  Illustrating.set (credit, data, item: bio, tag)
```

### Pictures.Set:own-starred-tag#3

Authored path: `Pictures.Set`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 4.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 12.

```reaction
when Illustrating.set (credit, data, item: bio, tag), asked by Pictures.Set:own-starred-tag#2
where
  earlier, RequestBoundary.request (bio, credit, data, path: "/bios/pictures/set", requestId, session, tag)
then
  RequestBoundary.respond (bio, requestId)
```

### Pictures.UnstarredLosesPicture

Authored path: `Pictures.UnstarredLosesPicture`.
- Covered by [Pictures on starred bio tags](../design/compositions/Pictures.md), line 30.

```reaction
when Tagging.setFavorite (favorite: false, item: bio, tag)
then
  Illustrating.remove (item: bio, tag)
```

### Sessions.CurrentAccount.CurrentUser

Authored path: `Sessions.CurrentAccount.CurrentUser`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 18.
- Covered by [Sessions](../design/compositions/Sessions.md), line 24.

```reaction
when RequestBoundary.request (path: "/auth/current", requestId, session)
then
  Sessioning.use (session)
```

### Sessions.CurrentAccount.CurrentUser#2

Authored path: `Sessions.CurrentAccount.CurrentUser`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 18.
- Covered by [Sessions](../design/compositions/Sessions.md), line 24.

```reaction
when Sessioning.use (session, subject: username), asked by Sessions.CurrentAccount.CurrentUser
where
  earlier, RequestBoundary.request (path: "/auth/current", requestId, session)
then
  RequestBoundary.respond (requestId, username)
```

### Sessions.EnteringApplication.Register

Authored path: `Sessions.EnteringApplication.Register`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 7.
- Covered by [Sessions](../design/compositions/Sessions.md), line 14.

```reaction
when RequestBoundary.request (password, path: "/auth/register", requestId, username)
then
  Authenticating.register (password, username)
```

### Sessions.EnteringApplication.Register#2

Authored path: `Sessions.EnteringApplication.Register`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 7.
- Covered by [Sessions](../design/compositions/Sessions.md), line 14.

```reaction
when Authenticating.register (password, username, account), asked by Sessions.EnteringApplication.Register
then
  Sessioning.start (subject: account)
```

### Sessions.EnteringApplication.Register#3

Authored path: `Sessions.EnteringApplication.Register`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 7.
- Covered by [Sessions](../design/compositions/Sessions.md), line 14.

```reaction
when Sessioning.start (subject: account, expiresAt, session), asked by Sessions.EnteringApplication.Register#2
where
  earlier, RequestBoundary.request (password, path: "/auth/register", requestId, username)
then
  RequestBoundary.respond (expiresAt, requestId, session, username: account)
```

### Sessions.EnteringApplication.SignIn

Authored path: `Sessions.EnteringApplication.SignIn`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 9.
- Covered by [Sessions](../design/compositions/Sessions.md), line 15.

```reaction
when RequestBoundary.request (password, path: "/auth/sign-in", requestId, username)
then
  Authenticating.authenticate (password, username)
```

### Sessions.EnteringApplication.SignIn#2

Authored path: `Sessions.EnteringApplication.SignIn`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 9.
- Covered by [Sessions](../design/compositions/Sessions.md), line 15.

```reaction
when Authenticating.authenticate (password, username, account), asked by Sessions.EnteringApplication.SignIn
then
  Sessioning.start (subject: account)
```

### Sessions.EnteringApplication.SignIn#3

Authored path: `Sessions.EnteringApplication.SignIn`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 9.
- Covered by [Sessions](../design/compositions/Sessions.md), line 15.

```reaction
when Sessioning.start (subject: account, expiresAt, session), asked by Sessions.EnteringApplication.SignIn#2
where
  earlier, RequestBoundary.request (password, path: "/auth/sign-in", requestId, username)
then
  RequestBoundary.respond (expiresAt, requestId, session, username: account)
```

### Sessions.LeavingApplication.SignOut

Authored path: `Sessions.LeavingApplication.SignOut`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 27.
- Covered by [Sessions](../design/compositions/Sessions.md), line 31.

```reaction
when RequestBoundary.request (path: "/auth/sign-out", requestId, session)
then
  Sessioning.end (session)
```

### Sessions.LeavingApplication.SignOut#2

Authored path: `Sessions.LeavingApplication.SignOut`.
- Covered by [Sessions](../design/compositions/Sessions.md), line 27.
- Covered by [Sessions](../design/compositions/Sessions.md), line 31.

```reaction
when Sessioning.end (session), asked by Sessions.LeavingApplication.SignOut
where
  earlier, RequestBoundary.request (path: "/auth/sign-out", requestId, session)
then
  RequestBoundary.respond (requestId, signedOut: true)
```

### Sharing.Displaying.DisplayBio

Authored path: `Sharing.Displaying.DisplayBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 17.
- Covered by [Sharing](../design/compositions/Sharing.md), line 27.

```reaction
when RequestBoundary.request (bio, path: "/sharing/display", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Displaying.DisplayBio:not-own-bio#2

Authored path: `Sharing.Displaying.DisplayBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 17.
- Covered by [Sharing](../design/compositions/Sharing.md), line 27.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Displaying.DisplayBio
where
  earlier, RequestBoundary.request (bio, path: "/sharing/display", requestId, session)
  no view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  RequestBoundary.respond (error: "BIO_NOT_FOUND", requestId)
```

### Sharing.Displaying.DisplayBio:own-bio#2

Authored path: `Sharing.Displaying.DisplayBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 17.
- Covered by [Sharing](../design/compositions/Sharing.md), line 27.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Displaying.DisplayBio
where
  earlier, RequestBoundary.request (bio, path: "/sharing/display", requestId, session)
  view "(bio) is one of (user)'s saved bios" with (bio, user)
then
  Publishing.publish (item: bio, publisher: user)
```

### Sharing.Displaying.DisplayBio:own-bio#3

Authored path: `Sharing.Displaying.DisplayBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 17.
- Covered by [Sharing](../design/compositions/Sharing.md), line 27.

```reaction
when Publishing.publish (item: bio, publisher: user), asked by Sharing.Displaying.DisplayBio:own-bio#2
where
  earlier, RequestBoundary.request (bio, path: "/sharing/display", requestId, session)
then
  RequestBoundary.respond (bio, requestId)
```

### Sharing.Displaying.HideBio

Authored path: `Sharing.Displaying.HideBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 20.
- Covered by [Sharing](../design/compositions/Sharing.md), line 28.

```reaction
when RequestBoundary.request (path: "/sharing/hide", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Displaying.HideBio#2

Authored path: `Sharing.Displaying.HideBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 20.
- Covered by [Sharing](../design/compositions/Sharing.md), line 28.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Displaying.HideBio
then
  Publishing.unpublish (publisher: user)
```

### Sharing.Displaying.HideBio#3

Authored path: `Sharing.Displaying.HideBio`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 20.
- Covered by [Sharing](../design/compositions/Sharing.md), line 28.

```reaction
when Publishing.unpublish (publisher: user, item: bio), asked by Sharing.Displaying.HideBio#2
where
  earlier, RequestBoundary.request (path: "/sharing/hide", requestId, session)
then
  RequestBoundary.respond (bio, requestId)
```

### Sharing.Displaying.Status

Authored path: `Sharing.Displaying.Status`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 21.
- Covered by [Sharing](../design/compositions/Sharing.md), line 26.

```reaction
when RequestBoundary.request (path: "/sharing/status", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Displaying.Status#2

Authored path: `Sharing.Displaying.Status`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 21.
- Covered by [Sharing](../design/compositions/Sharing.md), line 26.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Displaying.Status
where
  earlier, RequestBoundary.request (path: "/sharing/status", requestId, session)
then
  RequestBoundary.respond (requestId, sharing: former "how (user) is sharing" with (user))
```

### Sharing.Handles.ClaimHandle

Authored path: `Sharing.Handles.ClaimHandle`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 8.
- Covered by [Sharing](../design/compositions/Sharing.md), line 13.

```reaction
when RequestBoundary.request (handle, path: "/sharing/claim", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Handles.ClaimHandle#2

Authored path: `Sharing.Handles.ClaimHandle`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 8.
- Covered by [Sharing](../design/compositions/Sharing.md), line 13.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Handles.ClaimHandle
where
  earlier, RequestBoundary.request (handle, path: "/sharing/claim", requestId, session)
then
  Publishing.claim (handle, user)
```

### Sharing.Handles.ClaimHandle#3

Authored path: `Sharing.Handles.ClaimHandle`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 8.
- Covered by [Sharing](../design/compositions/Sharing.md), line 13.

```reaction
when Publishing.claim (handle, user), asked by Sharing.Handles.ClaimHandle#2
where
  earlier, RequestBoundary.request (handle, path: "/sharing/claim", requestId, session)
then
  RequestBoundary.respond (handle, requestId)
```

### Sharing.Handles.ReleaseHandle

Authored path: `Sharing.Handles.ReleaseHandle`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 9.
- Covered by [Sharing](../design/compositions/Sharing.md), line 14.

```reaction
when RequestBoundary.request (path: "/sharing/release", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Handles.ReleaseHandle#2

Authored path: `Sharing.Handles.ReleaseHandle`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 9.
- Covered by [Sharing](../design/compositions/Sharing.md), line 14.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Handles.ReleaseHandle
then
  Publishing.release (user)
```

### Sharing.Handles.ReleaseHandle#3

Authored path: `Sharing.Handles.ReleaseHandle`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 9.
- Covered by [Sharing](../design/compositions/Sharing.md), line 14.

```reaction
when Publishing.release (user), asked by Sharing.Handles.ReleaseHandle#2
where
  earlier, RequestBoundary.request (path: "/sharing/release", requestId, session)
then
  RequestBoundary.respond (released: true, requestId)
```

### Sharing.Listing.CloseToNewFriends

Authored path: `Sharing.Listing.CloseToNewFriends`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 33.
- Covered by [Sharing](../design/compositions/Sharing.md), line 38.

```reaction
when RequestBoundary.request (path: "/sharing/close", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Listing.CloseToNewFriends#2

Authored path: `Sharing.Listing.CloseToNewFriends`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 33.
- Covered by [Sharing](../design/compositions/Sharing.md), line 38.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Listing.CloseToNewFriends
then
  Publishing.unlist (publisher: user)
```

### Sharing.Listing.CloseToNewFriends#3

Authored path: `Sharing.Listing.CloseToNewFriends`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 33.
- Covered by [Sharing](../design/compositions/Sharing.md), line 38.

```reaction
when Publishing.unlist (publisher: user), asked by Sharing.Listing.CloseToNewFriends#2
where
  earlier, RequestBoundary.request (path: "/sharing/close", requestId, session)
then
  RequestBoundary.respond (open: false, requestId)
```

### Sharing.Listing.OpenToNewFriends

Authored path: `Sharing.Listing.OpenToNewFriends`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 31.
- Covered by [Sharing](../design/compositions/Sharing.md), line 37.

```reaction
when RequestBoundary.request (path: "/sharing/open", requestId, session)
then
  Sessioning.use (session)
```

### Sharing.Listing.OpenToNewFriends#2

Authored path: `Sharing.Listing.OpenToNewFriends`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 31.
- Covered by [Sharing](../design/compositions/Sharing.md), line 37.

```reaction
when Sessioning.use (session, subject: user), asked by Sharing.Listing.OpenToNewFriends
then
  Publishing.list (publisher: user)
```

### Sharing.Listing.OpenToNewFriends#3

Authored path: `Sharing.Listing.OpenToNewFriends`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 31.
- Covered by [Sharing](../design/compositions/Sharing.md), line 37.

```reaction
when Publishing.list (publisher: user), asked by Sharing.Listing.OpenToNewFriends#2
where
  earlier, RequestBoundary.request (path: "/sharing/open", requestId, session)
then
  RequestBoundary.respond (open: true, requestId)
```

### Sharing.PublicCards.ViewCard:displayed

Authored path: `Sharing.PublicCards.ViewCard`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 41.
- Covered by [Sharing](../design/compositions/Sharing.md), line 47.

```reaction
when RequestBoundary.request (handle, path: "/cards/view", requestId)
where
  view "the bio shown at (handle)" with (handle) has (bio)
then
  RequestBoundary.respond (card: former "the card of (bio)" with (bio), handle, requestId)
```

### Sharing.PublicCards.ViewCard:nothing-displayed

Authored path: `Sharing.PublicCards.ViewCard`.
- Covered by [Sharing](../design/compositions/Sharing.md), line 41.
- Covered by [Sharing](../design/compositions/Sharing.md), line 47.

```reaction
when RequestBoundary.request (handle, path: "/cards/view", requestId)
where
  no view "the bio shown at (handle)" with (handle)
then
  RequestBoundary.respond (error: "CARD_NOT_FOUND", requestId)
```

### Vocabulary.Tags.Details:known-tag

Authored path: `Vocabulary.Tags.Details`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 13.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 18.

```reaction
when RequestBoundary.request (path: "/tags/details", requestId, tag)
where
  Synonymizing._canonical (item: tag) has (canonical: main)
  Tagging._get (tag: main)
  whether Tagging._picture (tag: main) has (picture)
then
  RequestBoundary.respond (parents: former "the direct parent tags of (tag)" with (tag: main), picture, requestId)
```

### Vocabulary.Tags.Details:unknown-tag

Authored path: `Vocabulary.Tags.Details`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 13.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 18.

```reaction
when RequestBoundary.request (path: "/tags/details", requestId, tag)
where
  Synonymizing._canonical (item: tag) has (canonical: main)
  no Tagging._get (tag: main)
then
  RequestBoundary.respond (error: "TAG_NOT_FOUND", requestId)
```

### Vocabulary.Tags.SuggestTags

Authored path: `Vocabulary.Tags.SuggestTags`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 7.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 17.

```reaction
when RequestBoundary.request (limit, path: "/tags/suggest", requestId, text)
then
  RequestBoundary.respond (requestId, tags: former "the tags matching (text) up to (limit)" with (limit, text))
```

### Vocabulary.Templates.ListTemplates

Authored path: `Vocabulary.Templates.ListTemplates`.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 21.
- Covered by [Vocabulary](../design/compositions/Vocabulary.md), line 26.

```reaction
when RequestBoundary.request (path: "/templates/list", requestId)
then
  RequestBoundary.respond (requestId, templates: former "the templates")
```

## Endpoint input contracts

Before recording an action ask, the boundary rejects a body that is not an
object or lacks a required key. The response uses `INVALID_INPUT` and names
the path or missing key. A declared default fills an absent key. Endpoints
not listed here have no explicit input contract.

- `/account/delete` — requires `username`, `password`
- `/auth/current` — requires `session`
- `/auth/register` — requires `username`, `password`
- `/auth/sign-in` — requires `username`, `password`
- `/auth/sign-out` — requires `session`
- `/bios/boundaries` — requires `session`, `bio`, `boundaries`
- `/bios/details` — requires `session`, `bio`, `displayName`, `note`
- `/bios/discard` — requires `session`, `bio`
- `/bios/list` — requires `session`
- `/bios/look/font` — requires `session`, `bio`, `font`
- `/bios/look/palette` — requires `session`, `bio`, `palette`
- `/bios/look/reset` — requires `session`, `bio`
- `/bios/look/template` — requires `session`, `bio`, `template`
- `/bios/pictures/remove` — requires `session`, `bio`, `tag`
- `/bios/pictures/set` — requires `session`, `bio`, `tag`, `data`, `credit`
- `/bios/rename` — requires `session`, `bio`, `name`
- `/bios/start` — requires `session`, `name`
- `/bios/tags/add` — requires `session`, `bio`, `tag`
- `/bios/tags/favorite` — requires `session`, `bio`, `tag`, `favorite`
- `/bios/tags/picture` — requires `session`, `bio`, `tag`, `title`
- `/bios/tags/remove` — requires `session`, `bio`, `tag`
- `/bios/view` — requires `session`, `bio`
- `/cards/view` — requires `handle`
- `/characters/add` — requires `session`, `id`; fills `fandomTag` with null when absent
- `/contacts/set` — requires `session`, `links`, `discord`
- `/contacts/view` — requires `session`
- `/fandoms/add` — requires `session`, `id`
- `/fandoms/pictures/search` — requires `session`, `text`
- `/fandoms/request` — requires `session`, `name`
- `/fandoms/search` — requires `session`, `text`
- `/match/choose` — requires `session`, `handle`, `bio`, `interested`
- `/match/screen` — requires `session`
- `/match/seen` — requires `session`, `match`, `notice`
- `/match/undo` — requires `session`, `handle`, `bio`
- `/match/undo-choice` — requires `session`, `choice`
- `/match/updates` — requires `session`
- `/pairings/add` — requires `session`, `characters`
- `/pairings/suggest` — requires `session`, `text`
- `/search` — requires `session`, `tags`
- `/sharing/claim` — requires `session`, `handle`
- `/sharing/close` — requires `session`
- `/sharing/display` — requires `session`, `bio`
- `/sharing/hide` — requires `session`
- `/sharing/open` — requires `session`
- `/sharing/release` — requires `session`
- `/sharing/status` — requires `session`
- `/tags/details` — requires `tag`
- `/tags/suggest` — requires `text`; fills `limit` with null when absent
