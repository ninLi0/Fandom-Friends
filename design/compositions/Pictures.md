# Pictures on starred bio tags

The owner's editor keeps chosen pictures and credits in the current draft until
Save bio, along with tags and styling. The [set endpoint](reaction:Pictures.Set)
authenticates the caller, checks bio ownership, and requires
the supplied tag to be present and starred. It answers PICTURE_REQUIRES_STAR when
the prerequisite is missing and BIO_NOT_FOUND for another person's bio.
The star is Tagging's canonical `favorite` preference, including legacy saved
`starred` values. Clearing it through `/bios/tags/favorite` removes the picture.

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
until the local preview is ready. Unstarring or removing a tag removes its picture
from the draft, with an explanation next to the controls.

[Removing a picture](reaction:Pictures.Remove) checks ownership and is idempotent.
Reactions clear pictures when a tag is [unstarred](reaction:Pictures.UnstarredLosesPicture),
[removed](reaction:Pictures.RemovedTagLosesPicture), or its bio is
[discarded](reaction:Pictures.DiscardedBioLosesPictures). Post-upload reactions also
clear an upload if its [bio](reaction:Pictures.LatePictureNeedsBio) or
[star](reaction:Pictures.LatePictureNeedsStar) disappeared during decoding. Account deletion clears all owned bio pictures in one bulk action.

Moderators can merge or retire a tag (see Moderation). A merge moves each bio's star
to the tag it was merged into, so the bio's picture for the merged tag
[moves there too](reaction:Pictures.MergedTagMovesPictures); a bio that already had a
picture for that tag keeps it, and the other is removed. Retiring a tag
[removes every bio's picture for it](reaction:Pictures.RetiredTagLosesPictures).

The shared Card projection includes only pictures for currently starred tags.
Public cards, search, and matching follow the existing publication rules. Private
bios require owner authentication; no standalone public asset endpoint exposes
their images. Unpublishing removes current public access, although downloaded
copies remain with whoever downloaded them. Upload requests alone have a 3 MB
JSON body allowance; other endpoints retain the framework's 1 MB limit.
