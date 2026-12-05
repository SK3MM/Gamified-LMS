import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { updateProfile } from "../lib/session";
import { ApiError } from "../lib/api";
import { HEROES } from "../data/heroes";
import { useHero } from "../context/heroContext";
import { usePageTransition } from "../context/transitionContext";
import { useSound } from "../context/soundContext";
import "../styles/CharacterSelect.css";
 
import { getThemeIcons } from "../lib/themeIcons";
import { useTheme } from "../context/themeContext";

// How long the green "pressed" state shows before moving on to Home.
const CONFIRM_FEEDBACK_MS = 450;

export default function CharacterSelect() {
  const navigate = useNavigate();
  const { transitionTo } = usePageTransition();
  const { playHero, stopVoice } = useSound();
  const { mode } = useTheme();
  const icons = getThemeIcons(mode);

  // The picked hero lives in context so the app-level animated background
  // can swap "CHARACTER SELECTION" for the hero's title.
  const { activeHero, setActiveHeroId } = useHero();

  const [pressed, setPressed] = useState(false);
  const [message, setMessage] = useState("");
  const confirmed = useRef(false);

  // Leaving this page clears the pick, so coming back starts empty again.
  // A confirmed hero's "picked" line is left to finish on the way to Home.
  useEffect(() => {
    return () => {
      setActiveHeroId(null);
      if (!confirmed.current) stopVoice();
    };
  }, [setActiveHeroId, stopVoice]);

  function handlePick(heroId) {
    if (pressed) return;

    // The "select" line plays once per pick — again only after the player has
    // gone to another character and come back.
    if (activeHero?.id !== heroId) {
      playHero(HEROES.find((item) => item.id === heroId), "select");
    }

    setActiveHeroId(heroId);
    setMessage("");
  }

  async function handleConfirm() {
    if (!activeHero || pressed) return;

    setPressed(true); // violet -> green
    setMessage("");
    confirmed.current = true;
    playHero(activeHero, "picked"); // the "picked" line

    const minimumFeedback = new Promise((resolve) =>
      setTimeout(resolve, CONFIRM_FEEDBACK_MS)
    );

    try {
      await updateProfile({ heroId: activeHero.id });

      await minimumFeedback;
      await transitionTo("/home"); // diagonal wipe
    } catch (error) {
      console.error("Character selection error:", error);

      if (error instanceof ApiError && error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setMessage(error.message?.toUpperCase() || "COULD NOT SAVE CHARACTER.");
      confirmed.current = false;
      stopVoice();
      setPressed(false); // back to violet so the player can retry
    }
  }

  return (
    <section className="character-select">
      <h1 className="character-heading">
        <span>CHARACTER</span>
        <span>SELECTION</span>
      </h1>

      {/* Roster */}
      <aside className="character-roster">
        {HEROES.map((hero) => (
          <button
            key={hero.id}
            type="button"
            className={`character-icon ${
              activeHero?.id === hero.id ? "selected" : ""
            }`}
            data-sfx="selection"
            onClick={() => handlePick(hero.id)}
            aria-label={`Select ${hero.name}`}
            aria-pressed={activeHero?.id === hero.id}
          >
            <img src={hero.icon} alt="" />
          </button>
        ))}
      </aside>

      {/* Empty until a hero is picked. key => animation replays on every pick */}
      {activeHero && (
        <div className="character-stage" key={activeHero.id}>
          <div className="character-quote">
            <p>{activeHero.quote}</p>
          </div>

          <img
            className="character-art"
            src={activeHero.image}
            alt={activeHero.name}
          />
        </div>
      )}

      {message && <p className="character-error">{message}</p>}

      {/* Confirm: violet -> green while pressed, then Home */}
      <button
        className={`character-confirm ${pressed ? "is-pressed" : ""}`}
        type="button"
        data-sfx="click"
        disabled={!activeHero}
        onClick={handleConfirm}
        aria-label="Confirm character selection"
      >
        <img className="confirm-violet" src={icons.confirm} alt="" />
        <img className="confirm-green" src={icons.confirmPressed} alt="" />
      </button>
    </section>
  );
}
