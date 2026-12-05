import { useCallback, useEffect, useState } from "react";
import { BEFORE_GAME_POTIONS } from "../../shared/gameRules.js";
import { api } from "./api";
import { getProfile } from "./session";

// ---------------------------------------------------------------------------
// POTIONS (client side)
// ---------------------------------------------------------------------------
// The server keeps what the player owns (profile.potions) and the gold. Here:
//   usePotions()  — gold + owned potions, and which "before game" potions are
//                   switched on for the next game (kept for this visit)
//   buyPotion(id) — the SHOP's BUY
//   usePotionInGame(battleId, id) — tells the server a potion was used
// ---------------------------------------------------------------------------

const ARMED_KEY = "unform:armed-potions";

function readArmed() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(ARMED_KEY));
    return Array.isArray(saved) ? saved.filter((id) => BEFORE_GAME_POTIONS.includes(id)) : [];
  } catch {
    return [];
  }
}

function writeArmed(list) {
  try {
    sessionStorage.setItem(ARMED_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable — the choice only lasts for this screen */
  }
}

// The "before game" potions that are switched on and still owned.
export const armedFor = (potions) => readArmed().filter((id) => (potions[id] ?? 0) > 0);

// The potions switched on for the next game (the server checks that they are owned).
export const readArmedPotions = readArmed;

export function clearArmed() {
  writeArmed([]);
}

export function usePotions() {
  const [state, setState] = useState({ ready: false, gold: 0, potions: {} });
  const [armed, setArmed] = useState(readArmed);

  const refresh = useCallback(async () => {
    try {
      const profile = await getProfile();
      if (profile) setState({ ready: true, gold: profile.gold ?? 0, potions: profile.potions ?? {} });
    } catch {
      setState((current) => ({ ...current, ready: true }));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  const toggleArmed = useCallback((id) => {
    setArmed((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      writeArmed(next);
      return next;
    });
  }, []);

  return { ...state, armed: armed.filter((id) => (state.potions[id] ?? 0) > 0), toggleArmed, refresh, setState };
}

// -> the updated profile ({ gold, potions, ... }). Throws an ApiError
// (NOT ENOUGH GOLD ...) when the purchase is refused.
export async function buyPotion(itemId) {
  const { profile } = await api("/shop/buy", { method: "POST", body: { itemId } });
  return profile;
}

// Never throws: the effect is already on screen, the server just keeps count.
export async function reportPotion(battleId, potionId) {
  if (!battleId) return null;
  try {
    return await api(`/battles/${battleId}/potion`, { method: "POST", body: { potionId } });
  } catch (error) {
    console.error("Potion could not be reported:", error);
    return null;
  }
}
