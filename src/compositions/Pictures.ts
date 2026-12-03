import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { no, reaction, when, where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { maxPictureDataLength } from "../pictures.ts";
import { OwnBio } from "./Bios.ts";
import { bioOutput, bioTagInput, fromCookie, hasOnly, text, validator } from "./validators.ts";

const { Drafting, Illustrating, Sessioning, Tagging } = concepts;
const pictureInput = validator(value => hasOnly(value, ["session", "bio", "tag", "data", "credit"]) && fromCookie(value) &&
  text(value.bio, 128) && text(value.tag, 128) && text(value.data, maxPictureDataLength) &&
  typeof value.credit === "string" && value.credit.length <= 100,
"bio and tag must be identities, data must be a bounded image, and credit must be text");

const Set = endpoint("/bios/pictures/set", ({ session, user, bio, tag, data, credit }) => receive({ session, bio, tag, data, credit })
  .then(Sessioning.use({ session }).responds({ subject: user }))
  .then(
    where(OwnBio({ user, bio }), Tagging._cardTagsOf({ item: bio }).is({ tag, favorite: true }))
      .then(Illustrating.set({ item: bio, tag, data, credit }).responds({}))
      .then(respond({ bio })).named("own-starred-tag"),
    where(OwnBio({ user, bio }), no(Tagging._cardTagsOf({ item: bio }).is({ tag, favorite: true })))
      .then(respond({ error: "PICTURE_REQUIRES_STAR" })).named("not-starred"),
    where(no(OwnBio({ user, bio }))).then(respond({ error: "BIO_NOT_FOUND" })).named("not-own-bio"),
  ), { input: { required: ["session", "bio", "tag", "data", "credit"] }, validators: { input: pictureInput, output: bioOutput } });

const Remove = endpoint("/bios/pictures/remove", ({ session, user, bio, tag }) => receive({ session, bio, tag })
  .then(Sessioning.use({ session }).responds({ subject: user }))
  .then(
    where(OwnBio({ user, bio })).then(Illustrating.remove({ item: bio, tag }).responds({})).then(respond({ bio })).named("own-bio"),
    where(no(OwnBio({ user, bio }))).then(respond({ error: "BIO_NOT_FOUND" })).named("not-own-bio"),
  ), { input: { required: ["session", "bio", "tag"] }, validators: { input: bioTagInput, output: bioOutput } });

const UnstarredLosesPicture = reaction(({ bio, tag }) => when(Tagging.setFavorite({ item: bio, tag, favorite: false }).responds({}))
  .then(Illustrating.remove({ item: bio, tag })));
const RemovedTagLosesPicture = reaction(({ bio, tag }) => when(Tagging.remove({ item: bio, tag }).responds({}))
  .then(Illustrating.remove({ item: bio, tag })));
const DiscardedBioLosesPictures = reaction(({ bio }) => when(Drafting.discard({ draft: bio }).responds({}))
  .then(Illustrating.clear({ item: bio })));
// Image decoding is asynchronous: cleanup also handles a tag or bio removed while an upload was processing.
const LatePictureNeedsStar = reaction(({ bio, tag }) => when(Illustrating.set({ item: bio, tag }).responds({}))
  .where(no(Tagging._cardTagsOf({ item: bio }).is({ tag, favorite: true })))
  .then(Illustrating.remove({ item: bio, tag })));
const LatePictureNeedsBio = reaction(({ bio }) => when(Illustrating.set({ item: bio }).responds({}))
  .where(no(Drafting._owner({ draft: bio })))
  .then(Illustrating.clear({ item: bio })));
// A moderator's merge moves each bio's star to the tag merged into, so its picture moves there too; a bio that
// already had a picture there keeps that one. A retired tag takes every bio's picture for it.
const MergedTagMovesPictures = reaction(({ from, to }) => when(Tagging.retag({ from, to }).responds({}))
  .then(Illustrating.retag({ from, to })));
const RetiredTagLosesPictures = reaction(({ tag }) => when(Tagging.retire({ tag }).responds({}))
  .then(Illustrating.forgetTag({ tag })));

export const composition = {
  Set, Remove, UnstarredLosesPicture, RemovedTagLosesPicture, DiscardedBioLosesPictures, LatePictureNeedsStar, LatePictureNeedsBio,
  MergedTagMovesPictures, RetiredTagLosesPictures,
};
