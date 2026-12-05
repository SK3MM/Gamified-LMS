// ---------------------------------------------------------------------------
// POTION INVENTORY
// ---------------------------------------------------------------------------
// The power-ups a player owns, kept per player on this device (localStorage),
// like topics. The shop's side panel reads it, and the shop (BUY) / battles
// will use addPotion / usePotion once those are switched on.
//
//   { "freeze-potion": 2, "wisdom-potion": 1 }      item id -> how many
// ---------------------------------------------------------------------------

const key = (userId) => `unform:potions:${userId}`;

// -> { <item id>: count } with only the potions the player really owns.
export function readPotions(userId) {
  if (!userId) return {};

  try {
    const saved = JSON.parse(localStorage.getItem(key(userId)));
    if (!saved || typeof saved !== "object") return {};

    return Object.fromEntries(
      Object.entries(saved).filter(([, count]) => Number(count) > 0)
    );
  } catch {
    return {};
  }
}

function writePotions(userId, potions) {
  try {
    localStorage.setItem(key(userId), JSON.stringify(potions));
  } catch {
    /* storage unavailable — nothing to do */
  }
}

// Adds potions (a purchase, a reward). Returns the new inventory.
export function addPotion(userId, itemId, count = 1) {
  const potions = readPotions(userId);
  potions[itemId] = (potions[itemId] ?? 0) + count;
  writePotions(userId, potions);
  return potions;
}

// Uses one potion in a battle. Returns true when the player had one.
export function consumePotion(userId, itemId) {
  const potions = readPotions(userId);
  if (!potions[itemId]) return false;

  potions[itemId] -= 1;
  writePotions(userId, potions);
  return true;
}
