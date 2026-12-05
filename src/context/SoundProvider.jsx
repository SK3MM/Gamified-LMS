import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { DEFAULT_VOLUMES, SoundContext } from "./soundContext";
import { music } from "../lib/assets";

const homeMusic = music("BG-main");
const studyMusic = music("STUDY");
const modeMusic = music("MODE-BGM");
const gameplayTheme1 = music("GAMEPLAY-THEME1");
const gameplayTheme2 = music("GAMEPLAY-THEME2");

// Short interface sounds (src/assets/environment/music/)
const SFX = {
  click: music("click"), // confirm, select, start, play, home
  selection: music("selection"), // pressing a character icon
  transition: music("transition"), // the page wipe
};

const pickRandom = (list) => (list.length ? list[Math.floor(Math.random() * list.length)] : null);

// ---------------------------------------------------------------------------
// MUSIC 
// ---------------------------------------------------------------------------
// Every track loops. Which track plays on which screen:
//   home      character selection, Home, Shop, Progress
//   study     Library, Study
//   mode      the mode screens (Modes, Adventure, Daily Quest, Emperor)
//   gameplay  a battle (one of the two gameplay themes, picked per battle)
// Login / register / username stay silent. A track that continues from one
// screen to the next (Library -> Study) keeps playing without restarting.
// ---------------------------------------------------------------------------

const TRACKS = {
  home: { src: homeMusic, group: "home" },
  study: { src: studyMusic, group: "study" },
  mode: { src: modeMusic, group: "ingame" },
  gameplay1: { src: gameplayTheme1, group: "ingame" },
  gameplay2: { src: gameplayTheme2, group: "ingame" },
};

const VOLUMES_KEY = "unform:volumes";
const LEGACY_BGM_KEY = "unform:bgm-volume"; // the single BGM slider of before

const clamp = (value) => Math.min(100, Math.max(0, Math.round(Number(value) || 0)));

function readVolumes() {
  const volumes = { ...DEFAULT_VOLUMES };

  try {
    // the old single BGM volume becomes the starting point of the three BGM sliders
    const legacy = localStorage.getItem(LEGACY_BGM_KEY);
    if (legacy !== null) {
      volumes.home = volumes.study = volumes.ingame = clamp(legacy);
    }

    const saved = JSON.parse(localStorage.getItem(VOLUMES_KEY));
    if (saved && typeof saved === "object") {
      for (const key of Object.keys(DEFAULT_VOLUMES)) {
        if (key in saved) volumes[key] = clamp(saved[key]);
      }
    }
  } catch {
    /* defaults */
  }

  return volumes;
}

function trackForPath(pathname, gameplayPick) {
  const is = (route) => pathname === route || pathname.startsWith(`${route}/`);

  if (is("/character-selection") || is("/home") || is("/shop") || is("/progress")) {
    return "home";
  }
  if (is("/library") || is("/study")) return "study";
  if (/^\/play\/[^/]+\/start$/.test(pathname)) return gameplayPick;
  if (is("/play")) return "mode";
  return null;
}

export default function SoundProvider({ children }) {
  const { pathname } = useLocation();

  const audios = useRef({}); // track key -> Audio
  const currentTrack = useRef(null);
  const voice = useRef(null);
  const gameplayPick = useRef("gameplay1");

  const [volumes, setVolumes] = useState(readVolumes);
  const volumesRef = useRef(volumes);

  const levelOf = useCallback((key) => {
    const v = volumesRef.current;
    return (v.master / 100) * (v[TRACKS[key].group] / 100);
  }, []);

  const setVolume = useCallback((key, value) => {
    setVolumes((current) => {
      const next = { ...current, [key]: clamp(value) };
      try {
        localStorage.setItem(VOLUMES_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable — the volume still applies for this session */
      }
      return next;
    });
  }, []);

  // keep the playing track at the right level when a slider moves
  useEffect(() => {
    volumesRef.current = volumes;
    const key = currentTrack.current;
    if (key && audios.current[key]) audios.current[key].volume = levelOf(key);
    if (voice.current) voice.current.volume = (volumes.master / 100) * (volumes.character / 100);
  }, [volumes, levelOf]);

  // ----- background music -----
  useEffect(() => {
    // a new battle gets a (random) gameplay theme
    if (!/^\/play\/[^/]+\/start$/.test(pathname)) {
      gameplayPick.current = Math.random() < 0.5 ? "gameplay1" : "gameplay2";
    }

    const key = trackForPath(pathname, gameplayPick.current);

    if (currentTrack.current && currentTrack.current !== key) {
      const old = audios.current[currentTrack.current];
      old.pause();
      old.currentTime = 0;
    }
    currentTrack.current = key;

    if (!key) return undefined;

    if (!audios.current[key]) {
      const audio = new Audio(TRACKS[key].src);
      audio.loop = true;
      audios.current[key] = audio;
    }

    const audio = audios.current[key];
    audio.volume = levelOf(key);

    // Browsers block sound until the player has interacted with the page.
    // If that happens (e.g. a page refresh), start on the next tap / key.
    function retryOnInteraction() {
      audio.play().catch(() => {});
    }

    audio.play().catch(() => {
      window.addEventListener("pointerdown", retryOnInteraction, { once: true });
      window.addEventListener("keydown", retryOnInteraction, { once: true });
    });

    return () => {
      window.removeEventListener("pointerdown", retryOnInteraction);
      window.removeEventListener("keydown", retryOnInteraction);
    };
  }, [pathname, levelOf]);

  // ----- character voice lines -----
  const stopVoice = useCallback(() => {
    if (!voice.current) return;
    voice.current.pause();
    voice.current = null;
  }, []);

  const playVoice = useCallback(
    (src) => {
      stopVoice();
      if (!src) return;

      const v = volumesRef.current;
      const audio = new Audio(src);
      audio.volume = (v.master / 100) * (v.character / 100);
      voice.current = audio;
      audio.play().catch(() => {});
    },
    [stopVoice]
  );

  // A hero's own line for an event: select, picked, login, idle, hit,
  // takenHit, win, survive, lose. Events with several recordings (idle, hit,
  // takenHit) pick one at random.
  const playHero = useCallback(
    (hero, event) => {
      const line = hero?.sounds?.[event];
      playVoice(Array.isArray(line) ? pickRandom(line) : line);
    },
    [playVoice]
  );

<<<<<<< HEAD
  // Plays one file on top of whatever is playing (it does not cut the hero's
  // voice). `group` picks the volume slider: "sfx" or "character". A list picks
  // one file at random.
  const playClip = useCallback((source, group = "sfx") => {
    const src = Array.isArray(source) ? pickRandom(source) : source;
    if (!src) return;

    const v = volumesRef.current;
    const audio = new Audio(src);
    audio.volume = (v.master / 100) * ((v[group] ?? 100) / 100);
    audio.play().catch(() => {});
  }, []);

=======
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  // Interface sounds overlap freely (they do not cut a voice line).
  const playSfx = useCallback((name) => {
    const src = SFX[name];
    if (!src) return;

    const v = volumesRef.current;
    const audio = new Audio(src);
    audio.volume = (v.master / 100) * (v.sfx / 100);
    audio.play().catch(() => {});
  }, []);

  // Any button / card marked data-sfx="click" or data-sfx="selection" makes
  // its sound when pressed, so a page only has to add the attribute.
  useEffect(() => {
    function handleClick(event) {
      const target = event.target.closest?.("[data-sfx]");
      if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;
      playSfx(target.dataset.sfx);
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [playSfx]);

  const value = useMemo(
<<<<<<< HEAD
    () => ({ playVoice, playHero, playSfx, playClip, stopVoice, volumes, setVolume }),
    [playVoice, playHero, playSfx, playClip, stopVoice, volumes, setVolume]
=======
    () => ({ playVoice, playHero, playSfx, stopVoice, volumes, setVolume }),
    [playVoice, playHero, playSfx, stopVoice, volumes, setVolume]
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  );

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}
