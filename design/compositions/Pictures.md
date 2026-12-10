# Pictures on bio tags

The owner's editor keeps chosen pictures and credits in the current draft until
Save bio, along with tags and styling. The [set endpoint](reaction:Pictures.Set)
authenticates the caller, checks bio ownership, and requires the supplied tag to
be on the bio. It answers TAG_NOT_ADDED when the tag is missing and BIO_NOT_FOUND
for another person's bio. A picture does not need a star: the star (Tagging's
`favorite` preference) only marks a current favorite, so clearing it keeps the
picture. Until F7 a picture required a star; user testing showed that starring a
tag to add a picture was hard to discover.

```endpoints
Pictures.Set at /bios/pictures/set
Pictures.Remove at /bios/pictures/remove
```

Illustrating decodes accepted PNG, JPEG, or WebP data of at most 2 MB and 16
megapixels, rejects multi-frame images, then stores a normalized WebP without
embedded metadata. Each image has a maximum edge of 1280 pixels and a stored size
of 256 KB. At most five tags per bio have pictures. Credits are optional, trimmed
single lines of at most 100 characters. The concept knows nothing about accounts,
publication, or stars; those checks stay in this composition.

The browser previews chosen images without immediately uploading them. Saving
replaces changed pictures, removes deleted ones, and reloads normalized results.
Save as new copies them onto the new bio. Processing a file blocks save/navigation
until the local preview is ready. Removing a tag removes its picture from the
draft.

[Removing a picture](reaction:Pictures.Remove) checks ownership and is idempotent.
Reactions clear pictures when a tag is
[removed](reaction:Pictures.RemovedTagLosesPicture) or its bio is
[discarded](reaction:Pictures.DiscardedBioLosesPictures). Post-upload reactions also
clear an upload if its [bio](reaction:Pictures.LatePictureNeedsBio) or
[tag](reaction:Pictures.LatePictureNeedsTag) disappeared during decoding. Account deletion clears all owned bio pictures in one bulk action.

Moderators can merge or retire a tag (see Moderation). A merge moves each bio's tag,
with its star, to the tag it was merged into, so the bio's picture for the merged tag
[moves there too](reaction:Pictures.MergedTagMovesPictures); a bio that already had a
picture for that tag keeps it, and the other is removed. Retiring a tag
[removes every bio's picture for it](reaction:Pictures.RetiredTagLosesPictures).

The shared Card projection includes the pictures of the bio's current tags.
Public cards, search, and matching follow the existing publication rules. Private
bios require owner authentication; no standalone public asset endpoint exposes
their images. Unpublishing removes current public access, although downloaded
copies remain with whoever downloaded them. Upload requests alone have a 3 MB
JSON body allowance; other endpoints retain the framework's 1 MB limit.
