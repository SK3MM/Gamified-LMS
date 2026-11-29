import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { HEROES } from "../data/heroes";
import { useHero } from "../context/heroContext";
import { usePageTransition } from "../context/transitionContext";
import "../styles/CharacterSelect.css";

import confirmViolet from "../assets/confirm-Hover.svg"; // violet (resting)
import confirmGreen from "../assets/confirm-Default.svg"; // green (pressed)

// How long the green "pressed" state shows before moving on to Home.
const CONFIRM_FEEDBACK_MS = 450;

export default function CharacterSelect() {
  const navigate = useNavigate();
  const { transitionTo } = usePageTransition();

  // The picked hero lives in context so the app-level animated background
  // can swap "CHARACTER SELECTION" for the hero's title.
  const { activeHero, setActiveHeroId } = useHero();

  const [pressed, setPressed] = useState(false);
  const [message, setMessage] = useState("");

  // Leaving this page clears the pick, so coming back starts empty again.
  useEffect(() => {
    return () => setActiveHeroId(null);
  }, [setActiveHeroId]);

  function handlePick(heroId) {
    if (pressed) return;
    setActiveHeroId(heroId);
    setMessage("");
  }

  async function handleConfirm() {
    if (!activeHero || pressed) return;

    setPressed(true); // violet -> green
    setMessage("");

    const minimumFeedback = new Promise((resolve) =>
      setTimeout(resolve, CONFIRM_FEEDBACK_MS)
    );

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        navigate("/login", { replace: true });
        return;
      }

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          hero_id: activeHero.id,
          onboarding_completed: true,
        })
        .eq("id", user.id);

      if (updateError) throw updateError;

      await minimumFeedback;
      await transitionTo("/home"); // diagonal wipe
    } catch (error) {
      console.error("Character selection error:", error);
      setMessage(error.message?.toUpperCase() || "COULD NOT SAVE CHARACTER.");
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
        disabled={!activeHero}
        onClick={handleConfirm}
        aria-label="Confirm character selection"
      >
        <img className="confirm-violet" src={confirmViolet} alt="" />
        <img className="confirm-green" src={confirmGreen} alt="" />
      </button>
    </section>
  );
}
