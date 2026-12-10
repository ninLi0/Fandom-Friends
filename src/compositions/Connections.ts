import { endpoint, receive, respond } from "@mit-sdg/sync-engine/boundary";
import { compute, no, where, whether } from "@mit-sdg/sync-engine/language";
import { computations, concepts } from "../concepts.ts";
import { Card } from "./Bios.ts";
import { EligibleTarget } from "./Matching.ts";
import { PublicBio } from "./Sharing.ts";
import { choiceOutput, claimInput, fromCookie, hasOnly, text, undoPassInput, validCard, validator } from "./validators.ts";

const { Matching, Publishing, Sessioning } = concepts;
const sendStates = ["sent", "incoming", "connected"];
const cardStates = [...sendStates, "available", "unavailable", "needs-bio"];

const CardView = endpoint(
  "/connections/card",
  ({ session, handle, viewer, other, bio, listed, displayed, relationship, status, request }) =>
    receive({ session, handle })
      .then(Sessioning.use({ session }).responds({ subject: viewer }))
      .afterFlowSettles()
      .then(
        where(
          Publishing._byHandle({ handle }).is({ user: other }),
          Publishing._published({ publisher: other }).is({ item: bio, listed }),
          whether(Publishing._published({ publisher: viewer }).is({ item: displayed })),
          Matching._connection({ user: viewer, other }).is({ status: relationship, request }),
          compute(computations.connectionCardStatus, { viewer, other, listed, displayed, relationship }, status),
        ).then(respond({ handle, bio, card: Card({ bio }), status, request })).named("displayed"),
        where(no(PublicBio({ handle }))).then(respond({ error: "CARD_NOT_FOUND" })).named("unavailable"),
      ),
  { input: { required: ["session", "handle"] }, validators: {
    input: claimInput,
    output: validator(v => hasOnly(v, ["handle", "bio", "card", "status", "request"]) && text(v.handle, 128) && text(v.bio, 128) &&
      validCard(v.card) && typeof v.status === "string" && cardStates.includes(v.status) &&
      (v.status === "incoming" ? text(v.request, 128) : v.request === null), "response must contain the card, connection status, and any incoming request identity"),
  } },
);

const Send = endpoint(
  "/connections/send",
  ({ session, handle, bio, viewer, other, status }) =>
    receive({ session, handle, bio })
      .then(Sessioning.use({ session }).responds({ subject: viewer }))
      .afterFlowSettles()
      .then(
        where(EligibleTarget({ viewer, handle, bio }).is({ other }), Publishing._published({ publisher: viewer }))
          .then(Matching.requestConnection({ user: viewer, other }).responds({ status }))
          .then(respond({ status })).named("available"),
        where(EligibleTarget({ viewer, handle, bio }), no(Publishing._published({ publisher: viewer })))
          .then(respond({ error: "CONNECTION_BIO_REQUIRED" })).named("sender-needs-bio"),
        where(no(EligibleTarget({ viewer, handle, bio })))
          .then(respond({ error: "MATCH_CARD_UNAVAILABLE" })).named("unavailable"),
      ),
  { input: { required: ["session", "handle", "bio"] }, validators: {
    input: undoPassInput,
    output: validator(v => hasOnly(v, ["status"]) && typeof v.status === "string" && sendStates.includes(v.status),
      "response must contain the connection status"),
  } },
);

const Respond = endpoint(
  "/connections/respond",
  ({ session, request, accept, viewer }) => receive({ session, request, accept })
    .then(Sessioning.use({ session }).responds({ subject: viewer }))
    .then(Matching.respondToRequest({ user: viewer, request, accept }).responds({}))
    .then(respond({ saved: true })),
  { input: { required: ["session", "request", "accept"] }, validators: {
    input: validator(v => hasOnly(v, ["session", "request", "accept"]) && fromCookie(v) && text(v.request, 128) && typeof v.accept === "boolean",
      "send the connection request identity and whether to accept"),
    output: choiceOutput,
  } },
);

export const composition = { CardView, Send, Respond };
