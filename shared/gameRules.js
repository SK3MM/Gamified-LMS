// ---------------------------------------------------------------------------
// SHARED RULES  (used by the React app AND the server)
// ---------------------------------------------------------------------------
// Pure data + small helpers, no images or browser code, so both sides can
// import the same file. Every number that decides how a battle plays out, or
// how the AI writes for a student, lives here.
// ---------------------------------------------------------------------------

// ---------- education levels (chosen when registering) ----------
// `style` is what the AI is told, so lessons and questions match the student.
export const EDUCATION_LEVELS = [
  {
    id: "pre-primary",
    label: "PRE-PRIMARY",
    style:
      "very young children (about 3-6 years old). Use tiny sentences and the simplest everyday words. " +
      "Explain with things a small child knows (toys, animals, family, food). One idea at a time. " +
      "Friendly and playful tone. Keep every chapter very short.",
    chapters: { min: 2, max: 4 },
    chapterChars: "200-500",
    // the server refuses to publish a chapter that misses these
    chapterMinChars: 200,
    chapterMinPoints: 3,
  },
  {
    id: "elementary",
    label: "ELEMENTARY",
    style:
      "elementary school children (about 6-12 years old). Use short sentences and simple words. " +
      "Explain new words the first time they appear. Use everyday examples and small comparisons. " +
      "Friendly, encouraging tone.",
    chapters: { min: 3, max: 6 },
    chapterChars: "400-1000",
    chapterMinChars: 400,
    chapterMinPoints: 3,
  },
  {
    id: "high-school",
    label: "HIGH SCHOOL",
    style:
      "high school students (about 13-18 years old). Use clear language, introduce the proper terms and " +
      "explain them, give examples, and show cause and effect. Neutral, clear tone.",
    chapters: { min: 3, max: 8 },
    chapterChars: "600-1500",
    chapterMinChars: 600,
    chapterMinPoints: 3,
  },
  {
    id: "college",
    label: "COLLEGE",
    style:
      "college / university students. Use precise academic terminology, cover the ideas in depth, " +
      "include nuance, applications and how the ideas connect. Concise, professional tone.",
    chapters: { min: 3, max: 8 },
    chapterChars: "800-1800",
    chapterMinChars: 800,
    chapterMinPoints: 4,
  },
];

export const EDUCATION_LEVEL_IDS = EDUCATION_LEVELS.map((level) => level.id);

export const getEducationLevel = (id) =>
  EDUCATION_LEVELS.find((level) => level.id === id) ?? EDUCATION_LEVELS[2];

// ---------- question difficulty tiers ----------
export const DIFFICULTIES = ["easy", "normal", "hard", "nightmare"];

// ---------- game modes ----------
//   questions        random count between min and max, picked per match
//   seconds          timer for each question
//   maxErrors        mistakes that kill the player (player HP)
//   passPercent      share of questions that must be right to beat the boss
//   goldPerQuestion  reward rate. WIN pays rate x questions
//   survivable       false = NIGHTMARE (only WIN or LOSE)
//   potions          false = no potions can be used (NIGHTMARE)
export const GAME_MODES = {
  adventure: {
    id: "adventure",
    section: "adventure",
    label: "ADVENTURE",
    statKey: "adventure",
    lessons: { min: 1, max: 1 },
    questions: { min: 20, max: 35 },
    difficulty: "normal",
    seconds: 15,
    maxErrors: 10,
    passPercent: 50,
    goldPerQuestion: 5,
    survivable: true,
    potions: true,
  },
  "daily-quest": {
    id: "daily-quest",
    section: "daily-quest",
    label: "DAILY QUEST",
    statKey: "daily-quest",
    lessons: { min: 1, max: 3 },
    questions: { min: 10, max: 25 },
    difficulty: "easy",
    seconds: 10,
    maxErrors: 7,
    passPercent: 40,
    goldPerQuestion: 10,
    survivable: true,
    potions: true,
  },
  critical: {
    id: "critical",
    section: "emperor",
    label: "CRITICAL",
    statKey: "critical",
    lessons: { min: 3, max: 3 },
    questions: { min: 25, max: 40 },
    difficulty: "hard",
    seconds: 13,
    maxErrors: 10,
    passPercent: 70,
    goldPerQuestion: 17,
    survivable: true,
    potions: true,
  },
  nightmare: {
    id: "nightmare",
    section: "emperor",
    label: "NIGHTMARE",
    statKey: "nightmare",
    lessons: { min: 5, max: 5 },
    questions: { min: 35, max: 50 },
    difficulty: "nightmare",
    seconds: 15,
    maxErrors: 8,
    passPercent: 85,
    goldPerQuestion: 25,
    survivable: false,
    potions: false,
  },
};

// SURVIVED pays this share of the WIN reward (0.5 = half).
export const SURVIVED_REWARD_RATE = 0.5;

export function pickQuestionCount(mode) {
  const { min, max } = mode.questions;
  return min + Math.floor(Math.random() * (max - min + 1));
}

// Correct answers needed to beat the boss (= the boss's HP).
export function neededCorrect(total, mode) {
  return Math.min(total, Math.max(1, Math.ceil((total * mode.passPercent) / 100)));
}

// result: "win" | "survived" | "lose"
export function rewardFor(mode, total, result) {
  const full = mode.goldPerQuestion * total;
  if (result === "win") return full;
  if (result === "survived" && mode.survivable) {
    return Math.floor(full * SURVIVED_REWARD_RATE);
  }
  return 0;
}

// ---------- potions ----------
// Bought in the SHOP with gold (earned by playing quizzes). They can be used in
// ADVENTURE, DAILY QUEST and CRITICAL, never in NIGHTMARE.
//   when "before"   — activated on the Play screens, before the game starts
//   when "in-game"  — carried into the game and used from the battle screen
export const POTIONS = {
  "second-chance": {
    id: "second-chance",
    name: "SECOND CHANCE",
    description: "Revives you once when you are defeated in the middle of a quiz.",
    cost: 200,
    when: "before",
  },
  "double-coin-potion": {
    id: "double-coin-potion",
    name: "DOUBLE COIN POTION",
    description: "The gold you earn in the game is doubled.",
    cost: 250,
    when: "before",
  },
  "freeze-potion": {
    id: "freeze-potion",
    name: "FREEZE POTION",
    description: "Slows the clock: +5 seconds on the question. Once per question.",
    cost: 150,
    when: "in-game",
  },
  "wisdom-potion": {
    id: "wisdom-potion",
    name: "WISDOM POTION",
    description: "Reveals the right answer of the question.",
    cost: 150,
    when: "in-game",
  },
};

export const POTION_IDS = Object.keys(POTIONS);
export const BEFORE_GAME_POTIONS = POTION_IDS.filter((id) => POTIONS[id].when === "before");
export const IN_GAME_POTIONS = POTION_IDS.filter((id) => POTIONS[id].when === "in-game");

export const FREEZE_BONUS_SECONDS = 5; // FREEZE POTION
export const SECOND_CHANCE_HP_RATE = 0.5; // SECOND CHANCE brings back this share of the HP
export const DOUBLE_COIN_FACTOR = 2;

// ---------- lessons ----------
// A lesson can only be played once the student has studied at least this
// many of its chapters.
export const MIN_CHAPTERS_TO_PLAY = 1;

export const NOT_LEARNABLE_MESSAGE = "THIS LESSON IS NOT LEARNABLE";
export const NOT_AVAILABLE_MESSAGE = "THIS LESSON IS NOT AVAILABLE";
