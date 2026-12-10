import { api, reason, refused } from "./api.ts";

type UpdateAnswer = Exclude<Awaited<ReturnType<typeof api.match.updates>>, { error: unknown }>;
export type MatchUpdate = UpdateAnswer["matches"][number];
export type ConnectionRequest = UpdateAnswer["requests"][number];
type Listener = (matches: readonly MatchUpdate[], arrivals: readonly MatchUpdate[], requests: readonly ConnectionRequest[], newRequests: readonly ConnectionRequest[]) => void;
let account: string | undefined;
let generation = 0;
let initialized = false;
let updateError: string | undefined;
let matches: MatchUpdate[] = [];
let requests: ConnectionRequest[] = [];
const known = new Set<string>();
const seen = new Set<string>();
const listeners = new Set<Listener>();
const writes = new Map<string, Promise<boolean>>();
let reading: Promise<void> | undefined;
let timer: number | undefined;

function publish(arrivals: MatchUpdate[] = [], newRequests: ConnectionRequest[] = []) {
  for (const listener of listeners) listener(matches, arrivals, requests, newRequests);
}

export function watchMatchUpdates(listener: Listener) {
  listeners.add(listener);
  listener(matches, [], requests, []);
  return () => { listeners.delete(listener); };
}

export function matchUpdateStatus() { return { loaded: initialized, error: updateError }; }

export function wasMatchSeen(notice: string) { return seen.has(notice); }

/** A revoked session must not leave private notice names in the browser cache. */
function forgetUnauthorized(message: string) {
  generation += 1;
  initialized = false;
  updateError = message;
  matches = [];
  requests = [];
  known.clear(); seen.clear(); writes.clear();
  // Keep the account's polling schedule: a recovered session can load fresh data.
  // Older reads and acknowledgements cannot publish into this new generation.
  publish();
}

/** Poll only small match metadata, across signed-in pages and while visible. */
export function refreshMatchUpdates(): Promise<void> {
  if (reading) return reading;
  if (!account || document.hidden || writes.size) return Promise.resolve();
  const current = generation;
  const task = (async () => {
    const result = await api.match.updates({});
    if (generation !== current) return;
    if (refused(result)) {
      if (result.error === "UNAUTHORIZED") forgetUnauthorized(reason(result));
      else { updateError = reason(result); publish(); }
      return;
    }
    updateError = undefined;
    const arrivals = initialized ? result.matches.filter(row => !row.seen && !known.has(row.notice)) : [];
    for (const row of result.matches) {
      known.add(row.notice);
      if (row.seen) seen.add(row.notice);
    }
    const previousRequests = new Set(requests.map(row => row.request));
    const newRequests = result.requests.filter(row => !previousRequests.has(row.request));
    requests = result.requests;
    matches = result.matches.map(row => ({ ...row, seen: row.seen || seen.has(row.notice) }));
    initialized = true;
    publish(arrivals, newRequests);
  })();
  reading = task;
  void task.finally(() => { if (reading === task) reading = undefined; });
  return task;
}

/** A mutation must not reuse a poll that began before that mutation. */
export async function refreshMatchesAfterChoice() {
  await reading;
  await Promise.all(writes.values());
  await refreshMatchUpdates();
}

/** An acknowledgement follows any older read, so a stale poll cannot restore its badge. */
export function markMatchSeen(match: string, notice: string, stillVisible: () => boolean = () => true): Promise<boolean> {
  if (seen.has(notice)) return Promise.resolve(true);
  const pending = writes.get(notice);
  if (pending) return pending;
  if (!account) return Promise.resolve(false);
  const current = generation;
  const task = (async () => {
    await reading;
    if (generation !== current || document.hidden || !stillVisible()) return false;
    const result = await api.match.seen({ match, notice });
    if (generation !== current) return false;
    if (refused(result)) {
      if (result.error === "UNAUTHORIZED") forgetUnauthorized(reason(result));
      return false;
    }
    seen.add(notice);
    matches = matches.map(row => row.notice === notice ? { ...row, seen: true } : row);
    publish();
    return true;
  })();
  writes.set(notice, task);
  void task.finally(() => { if (writes.get(notice) === task) writes.delete(notice); });
  return task;
}

export function setMatchAccount(next: string | undefined) {
  if (account === next) return;
  account = next;
  generation += 1;
  initialized = false;
  updateError = undefined;
  matches = [];
  requests = [];
  known.clear(); seen.clear(); writes.clear();
  reading = undefined;
  window.clearInterval(timer);
  publish();
  if (account) {
    void refreshMatchUpdates();
    timer = window.setInterval(() => { void refreshMatchUpdates(); }, 15_000);
  }
}

window.addEventListener("focus", () => { void refreshMatchUpdates(); });
document.addEventListener("visibilitychange", () => { void refreshMatchUpdates(); });
