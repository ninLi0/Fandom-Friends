/**
 * Begins each started tag review in a flow of its own.
 *
 * The engine answers a request as soon as an answer exists, but the caller still waits for the rest of that
 * request's flow, up to its deadline. A review asks Claude about hundreds of tags and can take minutes, so it must
 * not run in the flow of the request that started it. After `/moderation/review` answers with a run, this begins
 * that run with a direct call, which is a flow of its own. The composition does the rest (src/compositions/Moderation.ts).
 */
import type { ConceptImplementation } from "@mit-sdg/sync-engine/assembly";
import type { Run } from "../concepts/Reviewing/Reviewing.ts";
import type { Reviewing } from "../concepts/Reviewing/registry.ts";

interface Invoking {
  invoke(path: string, input: unknown, options?: unknown): Promise<{ ok: boolean; value?: unknown }>;
}

type ReviewingActions = Pick<ConceptImplementation<typeof Reviewing>, "begin">;

export function beginReviewsInTheirOwnFlow(gateway: Invoking, application: { concepts: object }) {
  const invoke = gateway.invoke.bind(gateway);
  const reviewing = (application.concepts as unknown as { Reviewing: ReviewingActions }).Reviewing;
  gateway.invoke = async (path, input, options) => {
    const result = await invoke(path, input, options);
    const run = result.ok && path === "/moderation/review" ? (result.value as { run?: unknown }).run : undefined;
    if (typeof run === "string") {
      // Not awaited: the caller has its answer. Application.whenIdle() and drain still wait for this flow.
      void Promise.resolve(reviewing.begin({ run: run as Run })).catch((error: unknown) => {
        console.warn(`Tag review: the run could not begin: ${error instanceof Error ? error.message : String(error)}`);
      });
    }
    return result;
  };
}
