import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { former, where } from "@mit-sdg/sync-engine/language";
import { concepts } from "../concepts.ts";
import { contactsInput, contactsOutput, sessionOnlyInput } from "./validators.ts";

const { Contacting, Sessioning } = concepts;

/** Used only after a session identifies the owner or Matching establishes mutual interest. */
export const ContactDetails = former("the contact details of (owner)", ({ owner }, { links, discord }) =>
  where(Contacting._get({ owner }).is({ links, discord })).form({ links, discord }),
);

const View = endpoint(
  "/contacts/view",
  ({ session, owner }) => receive({ session })
    .then(Sessioning.use({ session }).responds({ subject: owner }))
    .then(respond({ contacts: ContactDetails({ owner }) })),
  { input: { required: ["session"] }, validators: { input: sessionOnlyInput, output: contactsOutput } },
);

const Set = endpoint(
  "/contacts/set",
  ({ session, owner, links, discord }) => receive({ session, links, discord })
    .then(Sessioning.use({ session }).responds({ subject: owner }))
    .then(Contacting.set({ owner, links, discord }).responds({}))
    .then(respond({ contacts: ContactDetails({ owner }) })),
  { input: { required: ["session", "links", "discord"] }, validators: { input: contactsInput, output: contactsOutput } },
);

export const composition = { View, Set, ContactDetails };
