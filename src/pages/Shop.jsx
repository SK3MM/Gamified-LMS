import { useState } from "react";
import { SHOP_ITEMS } from "../data/shopItems";
import { buyPotion, usePotions } from "../lib/potions";
import ReturnLink from "../components/ReturnLink";
import "../styles/SubPage.css";
import "../styles/Shop.css";

// Potion shop. BUY spends gold (earned by playing quizzes) and adds the potion
// to the player's potions. The side panel lists the potions the player owns.
export default function Shop() {
  const { gold, potions, setState } = usePotions();
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState("");

  const owned = SHOP_ITEMS.filter((item) => potions[item.id] > 0);

  async function handleBuy(item) {
    if (busyId) return;
    setBusyId(item.id);
    setMessage("");

    try {
      const profile = await buyPotion(item.id);
      setState({ ready: true, gold: profile.gold ?? 0, potions: profile.potions ?? {} });
      setMessage(`${item.name} BOUGHT.`);
    } catch (error) {
      setMessage(error.message || "COULD NOT BUY THAT.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="sub-page shop">
      <ReturnLink to="/home" />
      <h1 className="sr-only">Shop</h1>

      <p className="shop-gold">GOLDS {gold}</p>

      <ul className="shop-items">
        {SHOP_ITEMS.map((item) => (
          <li className="shop-item" key={item.id}>
            <div className="shop-card">
              <span className="shop-card-name">{item.name}</span>
              <span className="shop-card-text">{item.description}</span>
              <span className="shop-card-cost">{item.cost} GOLDS</span>
            </div>
            <button
              type="button"
              className="shop-buy"
              aria-label={`Buy ${item.name}`}
              disabled={busyId !== null}
              data-sfx="click"
              onClick={() => handleBuy(item)}
            >
              BUY
            </button>
          </li>
        ))}
      </ul>

      {message && (
        <p className="shop-message" role="status">
          {message}
        </p>
      )}

      {/* Side panel: the potions the player owns */}
      <aside className="shop-owned" aria-label="Your potions">
        <h2>YOUR POTIONS</h2>

        {owned.length === 0 && <p className="shop-owned-empty">NONE YET</p>}

        {owned.length > 0 && (
          <ul>
            {owned.map((item) => (
              <li key={item.id}>
                <span className="shop-owned-name">{item.name}</span>
                <span className="shop-owned-count">x{potions[item.id]}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </section>
  );
}
