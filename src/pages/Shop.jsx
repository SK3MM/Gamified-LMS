import { SHOP_ITEMS } from "../data/shopItems";
import { useTopics } from "../lib/topics";
import { readPotions } from "../lib/inventory";
import ReturnLink from "../components/ReturnLink";
import "../styles/SubPage.css";
import "../styles/Shop.css";

// Power-up shop. The layout follows the design; BUY has no effect yet (the
// shop is static for now). The side panel lists only the potions the player
// owns, so it stays empty until potions are added to the inventory.
export default function Shop() {
  const { userId } = useTopics();
  const potions = readPotions(userId);
  const owned = SHOP_ITEMS.filter((item) => potions[item.id] > 0);

  return (
    <section className="sub-page shop">
      <ReturnLink to="/home" />
      <h1 className="sr-only">Shop</h1>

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
            >
              BUY
            </button>
          </li>
        ))}
      </ul>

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
