import { POTIONS } from "../shared/gameRules.js";
import { col } from "./db.js";
import { HttpError } from "./http.js";
import { toProfile } from "./auth.js";

// ---------------------------------------------------------------------------
// SHOP — potions are bought with gold. The gold is taken and the potion added
// in ONE database update, so two quick presses can never spend gold twice.
//   users.potions  { <potion id>: how many }
// ---------------------------------------------------------------------------
export default function shopRoutes(route) {
  route("POST", "/api/shop/buy", { auth: true, maxBytes: 1_000 }, async ({ user, body }) => {
    const potion = POTIONS[String(body.itemId ?? "")];
    if (!potion) throw new HttpError(400, "BAD_ITEM", "UNKNOWN ITEM.");

    const updated = await col("users").findOneAndUpdate(
      { _id: user._id, gold: { $gte: potion.cost } },
      { $inc: { gold: -potion.cost, [`potions.${potion.id}`]: 1 } },
      { returnDocument: "after" }
    );

    if (!updated) throw new HttpError(402, "NOT_ENOUGH_GOLD", "NOT ENOUGH GOLD.");
    return { body: { profile: toProfile(updated) } };
  });
}
