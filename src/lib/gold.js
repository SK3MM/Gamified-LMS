import { supabase } from "./supabase";

// ---------------------------------------------------------------------------
// GOLD
// ---------------------------------------------------------------------------
// Gold lives in the player's profile row (profiles.gold) and is shown on Home.
// If the row cannot be updated (offline, no `gold` column, no update policy),
// the reward is kept on this device and pushed on the next Home visit, so a
// player never loses what they earned.
// ---------------------------------------------------------------------------

const pendingKey = (userId) => `unform:gold-pending:${userId}`;

export function readPendingGold(userId) {
  try {
    return Number(localStorage.getItem(pendingKey(userId))) || 0;
  } catch {
    return 0;
  }
}

function writePendingGold(userId, amount) {
  try {
    if (amount > 0) localStorage.setItem(pendingKey(userId), String(amount));
    else localStorage.removeItem(pendingKey(userId));
  } catch {
    /* storage unavailable */
  }
}

async function pushGold(userId, amount) {
  const { data, error } = await supabase
    .from("profiles")
    .select("gold")
    .eq("id", userId)
    .single();
  if (error) throw error;

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ gold: (data?.gold ?? 0) + amount })
    .eq("id", userId);
  if (updateError) throw updateError;
}

// Adds a match reward. Never throws.
export async function awardGold(userId, amount) {
  if (!userId || !(amount > 0)) return;

  const owed = readPendingGold(userId) + amount;
  try {
    await pushGold(userId, owed);
    writePendingGold(userId, 0);
  } catch (error) {
    console.error("Gold reward could not be saved yet:", error);
    writePendingGold(userId, owed);
  }
}

// Home: pushes any gold still waiting, and returns the gold to display.
export async function syncGold(userId, profileGold) {
  const base = profileGold ?? 0;
  const owed = readPendingGold(userId);
  if (owed <= 0) return base;

  try {
    await pushGold(userId, owed);
    writePendingGold(userId, 0);
    return base + owed;
  } catch {
    return base + owed;
  }
}
