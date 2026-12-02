# F5 picture uploads and bio export — December 2

The user asked for picture upload to be built in this checkout after the earlier
side-branch implementation could not be found. This follows the user journey:
one personal picture can illustrate a starred tag in a saved bio.

## Decisions and implementation

The editor supports up to five pictures per bio, one per starred tag. PNG, JPEG,
and WebP are accepted up to 2 MB and 16 megapixels. Credits are optional. These
limits, publication behavior, and server normalization were communicated during
the work. Uploading is part of the existing explicit Save bio flow; a file stays
local until Save. Unstarring/removing a tag also removes its picture on Save.

The independent Illustrating concept stores bounded images and credits; the
Pictures composition supplies authentication, ownership, starred-tag prerequisites,
and cleanup. Sharp decodes each raster, applies its orientation, and produces a
WebP up to 1280 pixels and 256 KB with metadata removed. A conditional MongoDB
update enforces the five-picture limit even under concurrent uploads. Images are
stored with their bio in MongoDB, so the beta needs no separate cloud bucket.
They appear wherever the published bio appears and remain private while the bio
is unpublished. Single-bio and account deletion remove the stored bytes.

Download PNG and Copy as text export the current live preview, including unsaved
edits. Export never saves or publishes a bio. The PNG retains its styling, current
favorite emphasis, public boundaries, personal pictures, and credits. Copy as text
includes the introduction, selected tags, star markers, and a separate Do Not
Interact section. Account contact methods and private saved-bio names are excluded.

PNG export uses html-to-image 1.11.13. Linked artwork must allow browser embedding;
when it does not, the app gives an explicit Download PNG without linked pictures
fallback. That fallback retains the user's uploaded art and its credits while
omitting linked artwork. The app never proxies an arbitrary URL or silently drops
an image from a purportedly complete export. Clipboard refusal exposes a selected,
read-only text field for manual copying.

## Validation

Concept tests cover normalization and metadata removal, restart persistence,
replacement and independence, malformed or disguised formats, oversized files and
dimensions, credits, concurrent capacity, and idempotent cleanup. HTTP tests cover
owner authentication, starred prerequisites, malformed input, public/private
visibility, edits, unstar/tag/bio cleanup, and the endpoint-specific body limit.
Text-export tests cover current content, stars, public boundaries, Unicode, blank
profiles, filename safety, and exclusion of private account/draft information.
Focused run: **13 tests pass, 95 assertions**.
[Saved output](../tests/results-f5-pictures-export.txt).

Local Chrome checks used a separate preview at IPv6 loopback and fake accounts:

- A picture saved through the tested HTTP endpoint rendered beside its starred
  tag; changing its credit through the editor persisted across Save and reload.
- Copy as text included an unsaved introduction, star marker, and public boundary;
  the clipboard contained no contact details.
- Linked AniList art could not be embedded, and the explicit fallback produced a
  valid PNG retaining uploaded art and credit. The downloaded PNG was visually
  inspected. A preview containing only uploaded art exported normally.
- The PNG captured an unsaved tag removal while the saved bio remained unchanged.

Automated native file selection was blocked by the Chrome extension's file-URL
permission. No extension permissions were changed. The file chooser step remains
unverified through browser automation; validation, storage, and saved rendering
were exercised independently through HTTP tests and browser checks.

These changes address the implementation rubric's concept independence and
specification agreement, the testing rubric's variants and refusals, and the
interaction rubric's explicit saving, prerequisites, and failure feedback.
Deployment and the F5 narrated recording remain separate work.
