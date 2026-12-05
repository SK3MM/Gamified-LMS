// ---------------------------------------------------------------------------
// PAGE PATHWAYS
// ---------------------------------------------------------------------------
// This file decides, per page, whether the DotGrid and the animated text
// background appear — and which background look the page uses.
//
//   • Add a route here  → that page opts IN.
//   • Remove it, or set `dotGrid: false` / `background: false` → opts OUT.
//   • Routes that are not listed get neither.
//
// The DotGrid component itself is untouched; only *where* it shows is
// controlled here.
// ---------------------------------------------------------------------------

// Background presets. `text` can be a string, or a function that receives
// `{ hero }` (the hero currently picked / owned) and returns a string.
// "#e03a3e" -> "rgba(224, 58, 62, 0.3)" so a hero's colour sits behind the UI
// at the same softness as the default grey text.
function tint(hex, alpha = 0.3) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const BACKGROUNDS = {
  // Login / Register / Username — the original tilted "UNFORM" text.
  text: {
    text: "UNFORM",
    rows: 10,
    tilt: -25,
    backgroundColor: "#f2f0e8",
    darkBackgroundColor: "#303030",
  },

  // Character selection — 2 straight rows moving in opposite directions.
  // Reads "CHARACTER SELECTION" until a hero is picked, then the hero title.
  characterSelection: {
    text: ({ hero }) => (hero ? hero.title : "CHARACTER SELECTION"),
    rows: 2,
    tilt: 0,
    fontSize: "44vh",
    gap: "0px",
    duration: 150,
    backgroundColor: "#f1eee6",
    darkBackgroundColor: "#303030",
    // Each hero's title takes the hero's own colour (ROUGE = red).
    textColor: ({ hero }) => (hero?.color ? tint(hero.color) : undefined),
  },

  // Study / modes — the plain flat light background from the design (no
  // text, no gradient), with the DotGrid on top.
  plain: {
    text: "",
    rows: 0,
    tilt: 0,
    backgroundColor: "#deddd8",
    darkBackgroundColor: "#303030",
  },

  Library: {
    text: "LIBRARY",
    rows: 2,
    tilt: 0,
    fontSize: "44vh",
    gap: "0px",
    duration: 1000,
    backgroundColor: "#f1eee6",
    darkBackgroundColor: "#303030",
  },

  Shop:{
    text: "SHOP",
    rows: 2,
    tilt: 0,
    fontSize: "44vh",
    gap: "0px",
    duration: 1000,
    backgroundColor: "#f1eee6",
    darkBackgroundColor: "#303030",
  },

  Progress:{
    text: "PROGRESS",
    rows: 2,
    tilt: 0,
    fontSize: "44vh",
    gap: "0px",
    duration: 1000,
    backgroundColor: "#f1eee6",
    darkBackgroundColor: "#303030",
  },

  Play:{
    text: "PLAY",
    rows: 2,
    tilt: 0,
    fontSize: "44vh",
    gap: "0px",
    duration: 1000,
    backgroundColor: "#f1eee6",
    darkBackgroundColor: "#303030",
  },
 
  home: {
    text: ({ username }) => (username ? username.toUpperCase() : "UNFORM"),
    rows: 7,
    tilt: -25,
    fontSize: "clamp(160px, 26vw, 380px)",
    duration: 250,
    backgroundColor: "#d8d7d2",
    darkBackgroundColor: "#303030",
  },
};

export const PAGE_LAYOUTS = {
  "/login": { dotGrid: true, background: "text" },
  "/register": { dotGrid: true, background: "text" },
  "/username": { dotGrid: true, background: "text" },
  "/character-selection": { dotGrid: true, background: "characterSelection" },
  "/home": { dotGrid: true, background: "home" },
  "/library": { dotGrid: true, background: "Library" },
  "/study": { dotGrid: true, background: "plain" },
  "/progress": { dotGrid: true, background: "Progress" },
  "/play": { dotGrid: true, background: "Play" },
  "/play/adventure": { dotGrid: true, background: "plain" },
  "/play/daily-quest": { dotGrid: true, background: "plain" },
  "/play/emperor": { dotGrid: true, background: "plain" },
  "/shop": { dotGrid: true, background: "Shop" },
};

const NO_LAYOUT = { dotGrid: false, background: false };

export function getPageLayout(pathname) {
  // a battle (/play/<mode>/start) draws its own scene: no DotGrid, no background.
  if (/^\/play\/[^/]+\/start$/.test(pathname)) return NO_LAYOUT;
  // /study/<topic id> shares the Study layout.
  if (pathname.startsWith("/study/")) return PAGE_LAYOUTS["/study"];
  // other /play/... screens (e.g. the Emperor lesson pick) look like the modes.
  if (pathname.startsWith("/play/")) return PAGE_LAYOUTS["/play"];
  return PAGE_LAYOUTS[pathname] ?? NO_LAYOUT;
}

// Turns a preset name (or an inline spec object) into AnimatedBackground props.
export function resolveBackground(preset, context = {}) {
  if (!preset) return null;

  const spec = typeof preset === "string" ? BACKGROUNDS[preset] : preset;
  if (!spec) return null;

  const { text, textColor, darkBackgroundColor, ...rest } = spec;

  return {
    ...rest,
    // the dark look uses the blueprint's GREY (BG) behind every page
    backgroundColor:
      context.theme === "dark"
        ? darkBackgroundColor ?? "#303030"
        : rest.backgroundColor,
    text: typeof text === "function" ? text(context) : text,
    textColor: typeof textColor === "function" ? textColor(context) : textColor,
  };
}
