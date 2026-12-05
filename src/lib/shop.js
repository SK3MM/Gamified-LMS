import { api } from "./api";

// ---------------------------------------------------------------------------
// SHOP
// ---------------------------------------------------------------------------
// Gold is kept on the server (it is paid there when a battle ends), so a
// purchase is confirmed there too: the price is checked against the catalogue
// in shared/potions.js and the gold is taken in one atomic update.
// -> { gold } — the balance left after the purchase
// ---------------------------------------------------------------------------
export async function buyPotion(itemId) {
  return api("/shop/buy", { method: "POST", body: { itemId } });
}
