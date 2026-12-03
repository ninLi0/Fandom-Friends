/** Account lifecycle coordination; each concept clears only the state it owns. */
import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { accountDeletedOutput } from "./account-validators.ts";
import { credentialsInput } from "./validators.ts";

const { Authenticating, Sessioning, Publishing, Drafting, Describing, Tagging, Templating, Contacting, Matching, Illustrating, Granting } = concepts;

/**
 * Fresh credentials are the authority, including on a retry after session revocation.
 * Draft identities stay available until all associated data has been removed, so a
 * failed cleanup can be retried. Work is a constant number of concept actions.
 */
const Delete = endpoint(
  "/account/delete",
  ({ username, password, account, items }) => receive({ username, password })
    .then(Authenticating.beginDeletion({ username, password }).responds({ account }))
    .then(Sessioning.endAll({ subject: account }).responds({}))
    .then(Publishing.forget({ user: account }).responds({}))
    .then(Matching.forget({ user: account }).responds({}))
    .then(Granting.forget({ user: account }).responds({}))
    .then(Contacting.set({ owner: account, links: [], discord: "" }).responds({}))
    .then(where(Drafting._ownedItems({ owner: account }).is({ items }))
      .then(Describing.clearItems({ items }).responds({}))
      .then(Tagging.clearItems({ items }).responds({}))
      .then(Templating.clearItems({ items }).responds({}))
      .then(Illustrating.clearItems({ items }).responds({}))
      .then(Drafting.forget({ owner: account }).responds({}))
      .then(Sessioning.endAll({ subject: account }).responds({}))
      .then(Authenticating.finishDeletion({ account }).responds({}))
      .then(respond({ deleted: true, signedOut: true }))),
  { input: { required: ["username", "password"] }, validators: { input: credentialsInput, output: accountDeletedOutput } },
);

export const composition = { Delete };
