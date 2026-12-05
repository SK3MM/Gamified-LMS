import { SECTIONS } from "../lib/topics";
import usePressNavigate from "../lib/usePressNavigate";
import ReturnLink from "../components/ReturnLink";
import PotionPanel from "../components/PotionPanel";
import "../styles/SubPage.css";
import "../styles/Play.css";

// MODES: Adventure, Daily Quest and Emperor.
export default function Play() {
  const { pressedId, press } = usePressNavigate();

  return (
    <section className="sub-page play">
      <ReturnLink to="/home" />
      <h1 className="sr-only">Modes</h1>

      {/* While one card is hovered / pressed, the others darken */}
      <div className={`play-cards ${pressedId ? "has-pressed" : ""}`}>
        {SECTIONS.map((section) => (
          <div className="play-item" key={section.id}>
            <button
              type="button"
              className={`play-card ${pressedId === section.id ? "is-pressed" : ""}`}
              data-sfx="click"
              onClick={() => press(section.id, `/play/${section.id}`)}
              aria-label={section.label}
            >
              {/* PLACEHOLDER for the section's icon picture */}
              <svg className="play-card-icon" viewBox="0 0 48 48" aria-hidden="true">
                <rect x="6" y="9" width="36" height="30" rx="3" fill="none" stroke="currentColor" strokeWidth="2.5" />
                <circle cx="17" cy="20" r="3.5" fill="currentColor" />
                <path d="M8 36l10-10 7 7 6-6 9 9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="play-card-name">{section.label}</span>
          </div>
        ))}
      </div>

      <PotionPanel strip note="NO POTIONS IN NIGHTMARE" />
    </section>
  );
}
