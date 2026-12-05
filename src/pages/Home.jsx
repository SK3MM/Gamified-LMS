import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getHeroById } from "../data/heroes";
import { useHero } from "../context/heroContext";
import { usePageTransition } from "../context/transitionContext";
import { useSound } from "../context/soundContext";
import { useTopics } from "../lib/topics";
import { getProfile, logout } from "../lib/session";
import { flushPendingBattles } from "../lib/battles";
import VolumeSlider from "../components/VolumeSlider";
import { getThemeIcons } from "../lib/themeIcons";
import { useTheme } from "../context/themeContext";
import "../styles/Home.css";

const WELCOME_KEY = "unform:welcome-back";
const IDLE_EVERY_MS = 2 * 60 * 1000; // an idle line every 2 minutes on Home

// Bottom navigation: each tab opens its own screen.
const TABS = [
  { label: "SHOP", path: "/shop" },
  { label: "LIBRARY", path: "/library" },
  { label: "PROGRESS", path: "/progress" },
];

export default function Home() {
  const navigate = useNavigate();
  const { setActiveHeroId, setUsername } = useHero();
  const { transitionTo } = usePageTransition();
  const { volumes, setVolume, playHero } = useSound();
  const { topics } = useTopics();
  const { mode, toggleMode } = useTheme();
  const icons = getThemeIcons(mode);

  const [profile, setProfile] = useState(null);
  const [gold, setGold] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const menuRef = useRef(null);

  // Load the signed-in player's profile, and send them back through
  // onboarding if a step is missing.
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      try {
        // results of battles that could not be sent yet (gold is paid by the server)
        await flushPendingBattles();

        const data = await getProfile();

        if (!data) {
          navigate("/login", { replace: true });
          return;
        }

        if (cancelled) return;

        if (!data.username) {
          navigate("/username", { replace: true });
          return;
        }

        if (!data.heroId) {
          navigate("/character-selection", { replace: true });
          return;
        }

        setProfile(data);
        setGold(data.gold ?? 0);
        setActiveHeroId(data.heroId);

        // back after 24 hours or more: the hero says hello (once per login)
        try {
          if (sessionStorage.getItem(WELCOME_KEY)) {
            sessionStorage.removeItem(WELCOME_KEY);
            playHero(getHeroById(data.heroId), "login");
          }
        } catch {
          /* storage unavailable */
        }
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
  }, [navigate, setActiveHeroId, setUsername, playHero]);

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

  const hero = getHeroById(profile?.heroId);
  const heroId = hero?.id;

  // While the player stays on Home, the hero speaks now and then (random line).
  useEffect(() => {
    if (!heroId) return undefined;

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") playHero(getHeroById(heroId), "idle");
    }, IDLE_EVERY_MS);

    return () => clearInterval(timer);
  }, [heroId, playHero]);

  async function handleLogout() {
    setMenuOpen(false);
    await logout().catch(() => {});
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
          aria-haspopup="true"
          aria-expanded={menuOpen}
        >
          <img src={icons.settings} alt="" draggable="false" />
        </button>

        {menuOpen && (
          <div className="home-menu" role="group" aria-label="Settings">
            {profile?.username && (
              <p className="home-menu-user">@{profile.username}</p>
            )}

            {/* Light / dark look */}
            <div className="home-menu-theme">
              <span className="home-menu-heading">APPEARANCE</span>
              <button
                type="button"
                className={`home-theme ${mode === "dark" ? "is-dark" : ""}`}
                role="switch"
                aria-checked={mode === "dark"}
                onClick={toggleMode}
              >
                <span className="home-theme-track" aria-hidden="true">
                  <i />
                </span>
                <span className="home-theme-text">DARK MODE</span>
              </button>
            </div>

            {/* Volume controls */}
            <div className="home-menu-volume">
              <span className="home-menu-heading">MASTER VOLUME</span>
              <VolumeSlider
                value={volumes.master}
                onChange={(value) => setVolume("master", value)}
              />

              <span className="home-menu-heading">BGM</span>
              <VolumeSlider
                label="HOME"
                value={volumes.home}
                onChange={(value) => setVolume("home", value)}
              />
              <VolumeSlider
                label="STUDY"
                value={volumes.study}
                onChange={(value) => setVolume("study", value)}
              />
              <VolumeSlider
                label="IN-GAME"
                value={volumes.ingame}
                onChange={(value) => setVolume("ingame", value)}
              />
              <VolumeSlider
                label="CHARACTER"
                value={volumes.character}
                onChange={(value) => setVolume("character", value)}
              />
              <VolumeSlider
                label="SFX"
                value={volumes.sfx}
                onChange={(value) => setVolume("sfx", value)}
              />
            </div>

            <button type="button" onClick={handleLogout}>
              LOG OUT
            </button>
          </div>
        )}
      </div>

      {/* Left: panel for the active tab */}
      <aside className="home-panel" aria-live="polite">
        <span className="home-panel-label">PROGRESS</span>

        {loadError && <p className="home-panel-text">{loadError}</p>}

        {!loadError && profile && (
          <>
            <dl className="home-stats">
              <div>
                <dt>HERO</dt>
                <dd>{hero ? hero.title : "—"}</dd>
              </div>
            </dl>

            {/* small progress of the library subjects */}
            {topics.length > 0 && (
              <ul className="home-subjects" aria-label="Library progress">
                {topics.map((topic) => (
                  <li key={topic.id}>
                    <span className="home-subject-row">
                      <span className="home-subject-name">{topic.name.toUpperCase()}</span>
                      <span className="home-subject-percent">{topic.progress}%</span>
                    </span>
                    <span className="home-subject-bar">
                      <i style={{ width: `${topic.progress}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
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
            key={tab.label}
            type="button"
            onClick={() => transitionTo(tab.path)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Bottom-right: violet corner + action circle */}
      <div className="home-corner">
        <button
          type="button"
          className="home-action"
          aria-label="Play"
          data-sfx="click"
          onClick={() => transitionTo("/play")}
        >
          PLAY
        </button>
      </div>
    </section>
  );
}
