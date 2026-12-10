# Bios

A person keeps several saved bios, so trying a new introduction never means
overwriting an old one. A bio's public details, tags and look belong to that bio alone.

Every request about one bio resolves the session to a person and then checks
that [the bio is one of theirs](view:Bios.Keeping.OwnBio). A bio that belongs to
someone else is answered exactly like a bio that does not exist, so nobody
learns which identities are in use.

A person [lists their saved bios](reaction:Bios.Keeping.ListBios), which are
[their drafts in name order](former:Bios.Keeping.SavedBios). They
[start a bio](reaction:Bios.Keeping.StartBio) under a name of their own,
[rename it](reaction:Bios.Keeping.RenameBio), and
[open it](reaction:Bios.Keeping.ViewBio) to see its name and
[its card](former:Bios.Keeping.Card) with its public display name and note, the bio's tags with
their favorite status, any shared catalog pictures, and artwork chosen for this bio, the broader tags each one lies under, and the look in effect. The editor's preview, the public page, and
a search result all show this same card.

Opening an owned bio also returns [its own font and palette overrides](former:Bios.Keeping.LookOverrides), each
null when inherited. The editor can therefore save without converting the
template's defaults into permanent overrides. Public cards expose only the
effective look.

The owner [sets the bio's public details](reaction:Bios.Keeping.SetBioDetails)
with a nonblank display name of at most 60 characters and an optional note of
at most 280 characters. These are separate from the private saved bio name.
Older bios without details return empty strings until their owner supplies them.

The owner can [set public boundary tags](reaction:Bios.Keeping.SetBioBoundaries)
as a separate Do Not Interact section. Up to ten short labels are kept with this
bio's description; they do not enter the shared tag vocabulary, change discovery
or recommendation results, or block another account. An empty list clears them.
All public card surfaces show saved boundaries, and editor changes stay local
until Save bio. Switching bios and Save as new preserve each bio's own list.

```endpoints
Bios.Keeping.ListBios at /bios/list
Bios.Keeping.StartBio at /bios/start
Bios.Keeping.ViewBio at /bios/view
Bios.Keeping.RenameBio at /bios/rename
Bios.Keeping.SetBioDetails at /bios/details
Bios.Keeping.SetBioBoundaries at /bios/boundaries
```

A person [discards a bio](reaction:Bios.Discarding.DiscardBio) they no longer
want. If it is the displayed bio it is taken down first, so the answer never
arrives while a discarded bio is still public. Afterwards the bio
[loses its tags](reaction:Bios.Discarding.DiscardedBioLosesItsTags) and
[loses its look](reaction:Bios.Discarding.DiscardedBioLosesItsLook), and
[loses its public details](reaction:Bios.Discarding.DiscardedBioLosesItsDetails), so nothing
of it is left behind.

```endpoints
Bios.Discarding.DiscardBio at /bios/discard
```

A person [adds a tag](reaction:Bios.Tagging.AddTag) to a bio or
[removes one](reaction:Bios.Tagging.RemoveTag). They can also
[set or clear an attached tag as a favorite](reaction:Bios.Tagging.SetFavoriteTag).
For each operation, the tag they picked
is first replaced by the main tag it stands for, so picking "Sousou no Frieren"
adds "Frieren", and a bio only ever holds main tags. Favorite status belongs to
one bio's attachment. The owner can also [choose artwork](reaction:Bios.Tagging.SetTagPicture)
for an [attached tag](view:Bios.Tagging.ArtworkTarget); the editor offers this for fandoms and characters, built in or imported. The server verifies the Commons file
before saving its current image and credit on the attachment. Each operation answers with the updated card.

An owner can [star or unstar an attached tag](reaction:Bios.Tagging.SetFavoriteTag).
Aliases resolve to the same canonical placement. Stars belong to this bio alone,
are removed with the tag, and affect the card's emphasis without changing search
membership or recommendation scores. Repeating a requested star state is safe.
The editor previews stars immediately and persists them with Save bio.

```endpoints
Bios.Tagging.AddTag at /bios/tags/add
Bios.Tagging.RemoveTag at /bios/tags/remove
Bios.Tagging.SetFavoriteTag at /bios/tags/favorite
Bios.Tagging.SetTagPicture at /bios/tags/picture
```

A bio shows the default template until its owner
[chooses a template](reaction:Bios.Styling.ChooseTemplate). The owner may also
[choose a font](reaction:Bios.Styling.ChooseFont) and
[a card color](reaction:Bios.Styling.ChoosePalette) of their own. The color
endpoint accepts a normalized six-digit hex color such as `#234ee8` or an
existing named palette. The chosen font and color stay when the owner switches
templates. The owner can [restore the template defaults](reaction:Bios.Styling.ResetLook).
Each operation answers with the updated card.

```endpoints
Bios.Styling.ChooseTemplate at /bios/look/template
Bios.Styling.ChooseFont at /bios/look/font
Bios.Styling.ChoosePalette at /bios/look/palette
Bios.Styling.ResetLook at /bios/look/reset
```
