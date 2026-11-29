import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { HEROES } from "../data/heroes";
import "../styles/CharacterSelect.css";

export default function CharacterSelect() {
  const navigate = useNavigate();

  const [selectedId, setSelectedId] = useState(HEROES[0].id);
  const [user, setUser] = useState(null);
  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [failedImages, setFailedImages] = useState({});

  const avatarRefs = useRef({});
  const hero = HEROES.find((h) => h.id === selectedId);

  // Only logged-in players can pick a hero. Preselect their saved hero.
  useEffect(() => {
    let active = true;

    async function load() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        navigate("/login", { replace: true });
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();

      if (!active) return;

      setUser(session.user);

      if (profile) {
        setUsername(profile.username);
        if (HEROES.some((h) => h.id === profile.hero_id)) {
          setSelectedId(profile.hero_id);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [navigate]);

  function markFailed(key) {
    setFailedImages((previous) => ({ ...previous, [key]: true }));
  }

  // Arrow keys move through the heroes, like a radio group.
  function handleKeyDown(event) {
    const steps = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(event.key in steps)) return;

    event.preventDefault();

    const current = HEROES.findIndex((h) => h.id === selectedId);
    const next =
      HEROES[(current + steps[event.key] + HEROES.length) % HEROES.length];

    setSelectedId(next.id);
    avatarRefs.current[next.id]?.focus();
  }

  async function handleSelect() {
    if (!user) return;

    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("profiles")
      .update({ hero_id: selectedId })
      .eq("id", user.id);

    if (error) {
      console.error(error);
      setMessage("COULD NOT SAVE YOUR HERO. TRY AGAIN");
      setSaving(false);
      return;
    }

    navigate(`/${username}`);
  }

  const artFailed = !hero.image || failedImages[`${hero.id}-art`];

  return (
    <section className="character-container">
      <div className="character-backdrop" aria-hidden="true">
        {hero.name}
      </div>

      <h1 className="character-title">
        CHARACTER
        <br />
        SELECTION
      </h1>

      <div
        className="character-roster"
        role="radiogroup"
        aria-label="Choose your hero"
        onKeyDown={handleKeyDown}
      >
        {HEROES.map((h) => {
          const isSelected = h.id === selectedId;
          const avatarFailed = !h.avatar || failedImages[`${h.id}-avatar`];

          return (
            <button
              key={h.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={h.name}
              tabIndex={isSelected ? 0 : -1}
              ref={(node) => {
                avatarRefs.current[h.id] = node;
              }}
              className={`character-avatar ${isSelected ? "is-selected" : ""}`}
              onClick={() => setSelectedId(h.id)}
            >
              {avatarFailed ? (
                <span className="character-avatar-fallback">{h.name[0]}</span>
              ) : (
                <img
                  src={h.avatar}
                  alt=""
                  onError={() => markFailed(`${h.id}-avatar`)}
                />
              )}
            </button>
          );
        })}
      </div>

      <p className="character-bubble" aria-live="polite">
        {hero.quote}
      </p>

      <div className="character-stage">
        {artFailed ? (
          <div key={hero.id} className="character-art character-art--placeholder">
            <span>{hero.name[0]}</span>
          </div>
        ) : (
          <img
            key={hero.id}
            className="character-art"
            src={hero.image}
            alt={hero.name}
            onError={() => markFailed(`${hero.id}-art`)}
          />
        )}
      </div>

      <div className="character-action">
        {message && <p className="character-message">{message}</p>}

        <button
          type="button"
          className="character-select-button"
          onClick={handleSelect}
          disabled={saving || !user}
        >
          {saving ? "SAVING..." : "SELECT"}
        </button>
      </div>
    </section>
  );
}