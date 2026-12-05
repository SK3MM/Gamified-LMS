import { POTIONS, POTION_IDS } from "../../shared/gameRules.js";

// Potions sold in the SHOP (the names, prices and effects live in
// shared/gameRules.js, so the server and the screens always agree).
export const SHOP_ITEMS = POTION_IDS.map((id) => POTIONS[id]);

export const getPotion = (id) => POTIONS[id] ?? null;
