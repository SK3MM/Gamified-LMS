import { heroAssets } from "../lib/assets";

// Each hero's pictures and sounds live in src/assets/Charater-list/<folder>/
// (img/ and sound/). `heroAssets` finds them by name, so a file can be
// replaced without touching this list.
//   icon   — roster icon       image — full body (character selection)
//   home   — half body (Home)   battle — battle art (optional)
//   sounds — select, picked, login, idle[], hit[], takenHit[], win, survive, lose
const hero = (folder, details) => ({ folder, ...details, ...heroAssets(folder) });

export const HEROES = [
  hero("luminary", {
    id: "hero-1",
    name: "Hero 1",
    title: "THE LUMINARY",
    color: "#8C6EF5",
<<<<<<< HEAD
    quote: "Every question holds a secret. Every secrets holds a little magic.",
=======
    quote: "Hehe... an excellent choice, if I may say so myself",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("maverik", {
    id: "hero-3",
    name: "Hero 3",
    title: "THE MAVERICK",
    color: "#c29219",
<<<<<<< HEAD
    quote: "I don't follow the rules. I learn them, then find a better way.",
=======
    quote: "Hmm... so, you've got your eyes on me? Interesting.",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("discipline", {
    id: "hero-4",
    name: "Hero 4",
    title: "THE DISCIPLINED",
    color: "#c61111",
<<<<<<< HEAD
    quote: "A thousand battles begin with a single decision. Make yours count.",
=======
    quote: "You seek a swordswoman? Then I shall hear your intentions.",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("strategiest", {
    id: "hero-5",
    name: "Hero 5",
    title: "THE STRATEGIST",
    color: "#582c09",
<<<<<<< HEAD
    quote: "A clever mind needs no sword. It only needs to know where to strike.",
=======
    quote: "Well, well... interested in my company? I must say, you have rather interesting taste.",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("conqurer", {
    id: "hero-6",
    name: "Hero 6",
    title: "THE CONQUEROR",
    color: "#461a3e",
<<<<<<< HEAD
    quote: "Fear is not my weakness. It is the weapon I lend to others.",
=======
    quote: "You seek strength... then look no further.",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("sage", {
    id: "hero-7",
    name: "Hero 7",
    title: "THE SAGE",
    color: "#e5d122",
<<<<<<< HEAD
    quote: "Knowledge is the greatest magic. Everything else is merely its application.",
=======
    quote: "Ah, a seeker of knowledge. What is it you wish to discover?",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("undying", {
    id: "hero-8",
    name: "Hero 8",
    title: "THE UNDYING",
    color: "#1acd17",
<<<<<<< HEAD
    quote: "You call it death?. I call it an inconvience beneath me.",
=======
    quote: "Oh? You've got a taste for the unusual. I like that.",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),

  hero("rouge", {
    id: "hero-9",
    name: "hero-9",
    title: "THE ROUGE",
    color: "#790608",
<<<<<<< HEAD
    quote: "Oh, don't look so troubled. You've only made the inevitable slightly more interesting.",
=======
    quote: "Oh? You picked me? Well, you've got good taste.",
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  }),
];

// The battle art used when a hero has none of its own.
export const DEFAULT_BATTLE_ART = HEROES.find((item) => item.battle)?.battle ?? null;

export function getHeroById(id) {
  return HEROES.find((item) => item.id === id) ?? null;
}
