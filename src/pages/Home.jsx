import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { getHeroById } from "../data/heroes";
import { useHero } from "../context/heroContext";
import "../styles/Home.css";

const TABS = ["UPGRADES", "LIBRARY", "STUDY", "PROGRESS"];

export default function Home() {
  const navigate = useNavigate();
  const { setActiveHeroId, setUsername } = useHero();

  const [profile, setProfile] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [activeTab, setActiveTab] = useState("PROGRESS");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const menuRef = useRef(null);
  const noticeTimer = useRef(null);

  // Load the signed-in player's profile, and send them back through
  // onboarding if a step is missing.
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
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

        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (error) throw error;
        if (cancelled) return;

        if (!data.username) {
          navigate("/username", { replace: true });
          return;
        }

        if (!data.hero_id) {
          navigate("/character-selection", { replace: true });
          return;
        }

        setProfile(data);
        setActiveHeroId(data.hero_id);
        setUsername(data.username); // drives the background text
      } catch (error) {
        console.error("Home load error:", error);
        if (!cancelled) setLoadError("COULD NOT LOAD YOUR PROFILE.");
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [navigate, setActiveHeroId, setUsername]);

  // Close the settings menu on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const hero = getHeroById(profile?.hero_id);
  const gold = profile?.gold ?? 0;

  function showNotice(text) {
    setNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 2200);
  }

  async function handleLogout() {
    setMenuOpen(false);
    await supabase.auth.signOut();
    setActiveHeroId(null);
    setUsername("");
    navigate("/login", { replace: true });
  }

  return (
    <section className="home">
      {/* Top-left: avatar + player tag (username) */}
      <div className="home-tag">
        <span>{profile?.username ? profile.username.toUpperCase() : "\u00A0"}</span>
      </div>
      <i className="home-tag-line" />

      <div className="home-avatar">
        {hero && <img src={hero.icon} alt={hero.name} />}
      </div>

      {/* Top-right: gold + settings */}
      <div className="home-gold">GOLDS {gold}</div>

      <div className="home-settings" ref={menuRef}>
        <button
          type="button"
          className="home-settings-button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Settings"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M19.14 12.94a7.07 7.07 0 0 0 .06-.94c0-.32-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96a.5.5 0 0 0-.61.22L2.65 8.84a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.07.63-.07.94s.03.63.07.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.39.31.61.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.04.24.25.42.5.42h3.84c.25 0 .46-.18.5-.42l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.09.48 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2Z"
            />
          </svg>
        </button>

        {menuOpen && (
          <div className="home-menu" role="menu">
            {profile?.username && (
              <p className="home-menu-user">@{profile.username}</p>
            )}
            <button type="button" role="menuitem" onClick={handleLogout}>
              LOG OUT
            </button>
          </div>
        )}
      </div>

      {/* Left: panel for the active tab */}
      <aside className="home-panel" aria-live="polite">
        <span className="home-panel-label">{activeTab}</span>

        {loadError && <p className="home-panel-text">{loadError}</p>}

        {!loadError && activeTab === "PROGRESS" && profile && (
          <dl className="home-stats">
            <div>
              <dt>PLAYER</dt>
              <dd>@{profile.username}</dd>
            </div>
            <div>
              <dt>HERO</dt>
              <dd>{hero ? hero.title : "—"}</dd>
            </div>
            <div>
              <dt>GOLDS</dt>
              <dd>{gold}</dd>
            </div>
          </dl>
        )}

        {!loadError && activeTab !== "PROGRESS" && (
          <p className="home-panel-text">COMING SOON</p>
        )}
      </aside>

      {/* Hero art (half body) */}
      {hero && (
        <img
          key={hero.id}
          className="home-hero"
          src={hero.home}
          alt={hero.name}
        />
      )}

      {/* Bottom navigation */}
      <nav className="home-nav" aria-label="Main">
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            className={activeTab === tab ? "active" : ""}
            aria-current={activeTab === tab ? "page" : undefined}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      {/* Bottom-right: violet corner + action circle */}
      <div className="home-corner">
        <button
          type="button"
          className="home-action"
          aria-label="Start battle"
          onClick={() => showNotice("BATTLES ARE COMING SOON")}
        />
      </div>

      {notice && (
        <p className="home-notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
