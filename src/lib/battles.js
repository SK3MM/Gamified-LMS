import { api, ApiError } from "./api";
import { refreshTopics } from "./topics";

// ---------------------------------------------------------------------------
// BATTLES
// ---------------------------------------------------------------------------
// The server picks the questions from the lessons' STORED quiz banks, and
// works out the reward when the match ends. If the match result cannot be
// delivered (offline), it is kept here and sent on the next Home visit, so a
// player never loses what they earned.
// ---------------------------------------------------------------------------

const PENDING_KEY = "unform:pending-battles";

// -> { battleId, potions, inventory, questions: [{ id, lessonName, type, prompt, choices, answerIndex }] }
// `potions`: the "before game" potions the player switched on (SECOND CHANCE,
// DOUBLE COIN). The reply also holds `potions` (active in this battle) and
// `inventory` (what the player still carries, for FREEZE / WISDOM).
export function startBattle(modeId, lessonIds, potions = []) {
  return api("/battles", { method: "POST", body: { modeId, lessonIds, potions } });
}

function readPending() {
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function writePending(list) {
  try {
    if (list.length > 0) localStorage.setItem(PENDING_KEY, JSON.stringify(list));
    else localStorage.removeItem(PENDING_KEY);
  } catch {
    /* storage unavailable */
  }
}

const isLost = (error) => !(error instanceof ApiError) || error.status === 0 || error.status >= 500;

// result: "win" | "survived" | "lose". Never throws.
export async function finishBattle(battleId, result) {
  if (!battleId) return;

  try {
    await api(`/battles/${battleId}/finish`, { method: "POST", body: { result } });
    refreshTopics().catch(() => {}); // the lesson's match stats changed
  } catch (error) {
    console.error("Could not report the match yet:", error);
    if (isLost(error)) writePending([...readPending(), { battleId, result }]);
  }
}

// Home: sends the results that are still waiting. Never throws.
export async function flushPendingBattles() {
  const waiting = readPending();
  if (waiting.length === 0) return;

  const stillWaiting = [];
  for (const item of waiting) {
    try {
      await api(`/battles/${item.battleId}/finish`, { method: "POST", body: { result: item.result } });
    } catch (error) {
      if (isLost(error)) stillWaiting.push(item);
    }
  }
  writePending(stillWaiting);
}
