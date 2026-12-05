// ---------------------------------------------------------------------------
// SFX — every short sound in the game
// ---------------------------------------------------------------------------
// The files live with their hero:
//   src/assets/<hero>/sound/{select,picked,login,idle-N,
//                                          hit-N,taken-hit-N,win,survive,lose}.m4a
//   src/assets/music/{click,selection,transition}.mp3
//
// A few heroes spell the same cue differently (lose / lost, survive / survived,
// select / Select), so the catalogue normalises the name once here and every
// caller just asks for "lose" or "survive". A missing cue is simply absent —
// the game stays silent instead of failing.
// ---------------------------------------------------------------------------

const heroFiles = import.meta.glob("../assets/*/sound/*.{m4a,mp3,ogg,wav}", {
  eager: true,
  query: "?url",
  import: "default",
});

const uiFiles = import.meta.glob("../assets/music/*.{mp3,m4a,ogg,wav}", {
  eager: true,
  query: "?url",
  import: "default",
});

// different spellings of the same cue -> one key
const ALIASES = {
  lost: "lose",
  survived: "survive",
  pick: "picked",
};

const RANDOM_CUES = new Set(["idle", "hit", "taken-hit"]);

function cueName(fileName) {
  const base = fileName.replace(/\.[^.]+$/, "").toLowerCase();
  const random = base.match(/^(idle|hit|taken-hit)-\d+$/);
  if (random) return random[1];
  return ALIASES[base] ?? base;
}

function buildHeroes() {
  const catalogue = {};

  for (const [path, src] of Object.entries(heroFiles)) {
    // ../assets/<hero>/sound/<file>
    const parts = path.split("/");
    const hero = parts[parts.length - 3];
    if (!hero) continue;

    const name = cueName(parts[parts.length - 1]);
    const bucket = (catalogue[hero] ??= {});

    if (RANDOM_CUES.has(name)) (bucket[name] ??= []).push(src);
    else bucket[name] = src;
  }

  // a fixed order, so a random idle line is not random per page load
  for (const bucket of Object.values(catalogue)) {
    for (const name of RANDOM_CUES) bucket[name]?.sort();
  }

  return catalogue;
}

function buildUi() {
  const catalogue = {};

  for (const [path, src] of Object.entries(uiFiles)) {
    const name = path.split("/").pop().replace(/\.[^.]+$/, "").toLowerCase();
    if (name === "click" || name === "selection" || name === "transition") {
      catalogue[name] = src;
    }
  }

  return catalogue;
}

export const HERO_SFX = buildHeroes();
export const UI_SFX = buildUi();

// -> a src, a random src for idle / hit cues, or null when the hero has no such sound
export function heroSfx(heroKey, name) {
  const cue = HERO_SFX[heroKey]?.[name];
  if (!cue) return null;
  if (Array.isArray(cue)) return cue[Math.floor(Math.random() * cue.length)] ?? null;
  return cue;
}

export function uiSfx(name) {
  return UI_SFX[name] ?? null;
}
