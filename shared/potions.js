// ---------------------------------------------------------------------------
// POTIONS  (shared by the app and the server)
// ---------------------------------------------------------------------------
//   when: "pre"    -> activated BEFORE the battle starts
//   when: "ingame" -> used while answering
// Every mode except NIGHTMARE lets potions in (see POTION_MODES).
// ---------------------------------------------------------------------------

export const POTION_MODES = ["adventure", "daily-quest", "critical"];

export const POTIONS = [
  {
    id: "second-chance",
    name: "SECOND CHANCE",
    description: "Revives you once when you are defeated mid quiz.",
    cost: 200,
    when: "pre",
  },
  {
    id: "freeze-potion",
    name: "FREEZE POTION",
    description: "Slows the timer for at least +5 seconds.",
    cost: 150,
    when: "ingame",
  },
  {
    id: "wisdom-potion",
    name: "WISDOM POTION",
    description: "Reveals one answer in the quiz.",
    cost: 150,
    when: "ingame",
  },
  {
    id: "double-coin-potion",
    name: "DOUBLE COIN",
    description: "Doubles the coins you earn in the battle.",
    cost: 250,
    when: "pre",
  },
];

export const POTION_BY_ID = Object.fromEntries(POTIONS.map((item) => [item.id, item]));

export const potionsAllowedIn = (modeId) => POTION_MODES.includes(modeId);
