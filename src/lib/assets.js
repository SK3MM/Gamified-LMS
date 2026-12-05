// ---------------------------------------------------------------------------
// ASSETS — one place that finds every picture and sound in src/assets.
// ---------------------------------------------------------------------------
// The files stay exactly where they are placed (see the tree below); pages
// never import a file by its full path. They ask for it by name here, so a
// file can be moved or re-exported (even with a build hash in its name,
// like Character-icon5-DJ0oDOj5.jpg) without touching any page.
//
//   src/assets/
//     Charater-list/<hero>/img/    icon, default (full body), half (home), battle
<<<<<<< HEAD
//     Charater-list/<hero>/sound/  select, picked, login, idle*, hit*, taken-hit*,
//                                  weapon, win, survive, lose
//     Enemy/                       enemy pictures + hit*, taken-hit* voices
//     environment/bg/              battle backgrounds (one is picked per battle)
=======
//     Charater-list/<hero>/sound/  select, picked, login, idle-1..5, hit-1/2,
//                                  taken-hit-1/2, win, survive, lose
//     Enemy/                       enemy art
//     environment/bg/              battle background
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
//     environment/music/           BGM tracks + click / selection / transition
//     environment/dark-gold/       UI artwork of the dark (gold) look
//     environment/light-purple/    UI artwork of the light (purple) look
// ---------------------------------------------------------------------------

const FILES = import.meta.glob("../assets/**/*.{png,jpg,jpeg,webp,svg,m4a,mp3,ogg}", {
  eager: true,
  query: "?url",
  import: "default",
});

// [{ dir: "Charater-list/sage/img", file: "Character_half6-0C21NHba.png", url }]
const ENTRIES = Object.entries(FILES).map(([path, url]) => {
  const rel = path.replace("../assets/", "");
  const cut = rel.lastIndexOf("/");
  return { dir: rel.slice(0, cut), file: rel.slice(cut + 1), url };
});

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// `name` may carry a build hash: "Return-G" finds "Return-G-KiYY1toN.svg".
function nameMatcher(name) {
  return new RegExp(`^${escape(name)}(-[\\w-]{8})?\\.[a-z0-9]+$`, "i");
}

<<<<<<< HEAD
const sameDir = (a, b) => a.toLowerCase() === b.toLowerCase(); // folder case does not matter

const IMAGE = /\.(png|jpe?g|webp|svg)$/i;
const AUDIO = /\.(m4a|mp3|ogg)$/i;

=======
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
// url of the first file in `dir` whose name matches (a string name, a list of
// names, or a RegExp). null when there is none.
export function findAsset(dir, names) {
  const tests = (Array.isArray(names) ? names : [names]).map((name) =>
    name instanceof RegExp ? name : nameMatcher(name)
  );
  for (const test of tests) {
<<<<<<< HEAD
    const hit = ENTRIES.find((entry) => sameDir(entry.dir, dir) && test.test(entry.file));
=======
    const hit = ENTRIES.find((entry) => entry.dir === dir && test.test(entry.file));
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
    if (hit) return hit.url;
  }
  return null;
}

<<<<<<< HEAD
// Every file in `dir` (in name order). `match` keeps only the names that match
// a RegExp; `kind` keeps only pictures (IMAGE) or only sounds (AUDIO).
// Add a file to the folder and it is included — no code to edit.
export function listAssets(dir, { match = null, kind = null } = {}) {
  return ENTRIES.filter(
    (entry) =>
      sameDir(entry.dir, dir) && (!match || match.test(entry.file)) && (!kind || kind.test(entry.file))
  )
    .sort((a, b) => a.file.localeCompare(b.file, undefined, { numeric: true }))
    .map((entry) => entry.url);
}

export const pickOne = (list) => (list.length ? list[Math.floor(Math.random() * list.length)] : null);
=======
export const listAssets = (dir) => ENTRIES.filter((entry) => entry.dir === dir).map((entry) => entry.url);
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc

// ---------- environment ----------
export const MUSIC_DIR = "environment/music";
export const music = (name) => findAsset(MUSIC_DIR, name);
<<<<<<< HEAD

// Every battle picks one background at random from environment/bg and one
// enemy from the Enemy folder — just drop more files in.
export const battleBackgrounds = () => listAssets("environment/bg", { kind: IMAGE });
export const randomBattleBackground = () => pickOne(battleBackgrounds());

// An enemy = a picture from Enemy/ plus its voice lines:
//   hit*.m4a        when the enemy hits the hero
//   taken-hit*.m4a  when the hero hits the enemy
export function randomEnemy() {
  return {
    image: pickOne(listAssets("Enemy", { kind: IMAGE })),
    sounds: {
      hit: listAssets("Enemy", { match: /^hit/i, kind: AUDIO }),
      takenHit: listAssets("Enemy", { match: /^taken-?hit/i, kind: AUDIO }),
    },
  };
}

// ---------- characters ----------
// `folder` is the hero's folder inside Charater-list. Every sound is a LIST:
// all files whose name starts with the event name join the random pick
// (hit-1, hit-2, hit-3 ...), so adding a variation needs no code change.
export function heroAssets(folder) {
  const img = `Charater-list/${folder}/img`;
  const snd = `Charater-list/${folder}/sound`;
  const sounds = (match) => listAssets(snd, { match, kind: AUDIO });
=======
export const battleBackground = () => findAsset("environment/bg", /^Battle_bg/i);
export const enemyArt = () => findAsset("Enemy", /^Enemy1/i);

// ---------- characters ----------
// `folder` is the hero's folder inside Charater-list.
export function heroAssets(folder) {
  const img = `Charater-list/${folder}/img`;
  const snd = `Charater-list/${folder}/sound`;

  const all = (...names) => names.map((name) => findAsset(snd, name)).filter(Boolean);
  const idle = all("idle-1", "idle-2", "idle-3", "idle-4", "idle-5");
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc

  return {
    icon: findAsset(img, /^(Character-)?icon/i),
    image: findAsset(img, /^(Character_)?default/i),
    home: findAsset(img, /^(Character_)?half/i),
    battle: findAsset(img, /^(Character_)?battle/i),
    sounds: {
<<<<<<< HEAD
      select: sounds(/^select/i),
      picked: sounds(/^picked/i),
      login: sounds(/^login/i),
      idle: sounds(/^idle/i),
      hit: sounds(/^hit/i),
      takenHit: sounds(/^taken-?hit/i),
      weapon: sounds(/^weapon/i), // the weapon's sound when the hero hits the enemy
      win: sounds(/^win/i),
      survive: sounds(/^surviv/i),
      lose: sounds(/^(lose|lost)/i),
=======
      select: findAsset(snd, "select"),
      picked: findAsset(snd, "picked"),
      login: findAsset(snd, "login"),
      idle,
      hit: all("hit-1", "hit-2"),
      takenHit: all("taken-hit-1", "taken-hit-2"),
      win: findAsset(snd, "win"),
      survive: findAsset(snd, ["survive", "survived"]),
      lose: findAsset(snd, ["lose", "lost"]),
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
    },
  };
}
