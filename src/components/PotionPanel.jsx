import { BEFORE_GAME_POTIONS, IN_GAME_POTIONS } from "../../shared/gameRules.js";
import { getPotion } from "../data/shopItems";
import { usePotions } from "../lib/potions";
import "../styles/PotionPanel.css";

// Bottom-left panel of the Play screens: the potions the player owns.
//   SECOND CHANCE / DOUBLE COIN   — switched ON here, before the game starts
//   FREEZE / WISDOM               — carried into the game (used from the battle)
<<<<<<< HEAD
// No potion can be used in NIGHTMARE (`disabled`).
export default function PotionPanel({ disabled = false }) {
=======
// No potion can be used in NIGHTMARE (`disabled`). `strip` is the low, wide
// version for the mode screens (their cards fill the middle of the screen).
export default function PotionPanel({ disabled = false, strip = false, note = "" }) {
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  const { ready, potions, armed, toggleArmed } = usePotions();
  const rows = [...BEFORE_GAME_POTIONS, ...IN_GAME_POTIONS].filter((id) => potions[id] > 0);

  return (
    <aside
<<<<<<< HEAD
      className={`potion-panel ${disabled ? "is-disabled" : ""}`}
=======
      className={`potion-panel ${strip ? "is-strip" : ""} ${disabled ? "is-disabled" : ""}`}
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
      aria-label="Potions"
    >
      <h2>POTIONS</h2>

      {disabled && <p className="potion-note">NO POTIONS IN NIGHTMARE</p>}

      {!disabled && ready && rows.length === 0 && (
        <p className="potion-note">NONE YET — BUY SOME IN THE SHOP</p>
      )}

      {!disabled && rows.length > 0 && (
        <ul>
          {rows.map((id) => {
            const potion = getPotion(id);
            const before = potion.when === "before";
            const on = armed.includes(id);

            return (
              <li key={id} className={on ? "is-on" : ""}>
                <span className="potion-name">
                  {potion.name}
                  <b>x{potions[id]}</b>
                </span>

                {before ? (
                  <button
                    type="button"
                    className="potion-toggle"
                    aria-pressed={on}
                    data-sfx="click"
                    onClick={() => toggleArmed(id)}
                  >
                    {on ? "ACTIVE" : "ACTIVATE"}
                  </button>
                ) : (
                  <span className="potion-tag">IN GAME</span>
                )}
              </li>
            );
          })}
        </ul>
      )}

<<<<<<< HEAD
=======
      {!disabled && note && <p className="potion-note">{note}</p>}
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
    </aside>
  );
}
