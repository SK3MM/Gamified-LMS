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
  },
  {
    id: "high-school",
    label: "HIGH SCHOOL",
    style:
      "high school students (about 13-18 years old). Use clear language, introduce the proper terms and " +
      "explain them, give examples, and show cause and effect. Neutral, clear tone.",
    chapters: { min: 3, max: 8 },
    chapterChars: "600-1500",
  },
  {
    id: "college",
    label: "COLLEGE",
    style:
      "college / university students. Use precise academic terminology, cover the ideas in depth, " +
      "include nuance, applications and how the ideas connect. Concise, professional tone.",
    chapters: { min: 3, max: 8 },
    chapterChars: "800-1800",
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
export const GAME_MODES = {
  adventure: {
    id: "adventure",
    section: "adventure",
    label: "ADVENTURE",
    statKey: "adventure",
    lessons: { min: 1, max: 1 },
    questions: { min: 20, max: 35 },
    difficulty: "normal",
    seconds: 10,
    maxErrors: 10,
    passPercent: 50,
    goldPerQuestion: 5,
    survivable: true,
  },
  "daily-quest": {
    id: "daily-quest",
    section: "daily-quest",
    label: "DAILY QUEST",
    statKey: "daily-quest",
    lessons: { min: 1, max: 3 },
    questions: { min: 10, max: 25 },
    difficulty: "easy",
    seconds: 6,
    maxErrors: 7,
    passPercent: 40,
    goldPerQuestion: 10,
    survivable: true,
  },
  critical: {
    id: "critical",
    section: "emperor",
    label: "CRITICAL",
    statKey: "critical",
    lessons: { min: 3, max: 3 },
    questions: { min: 25, max: 40 },
    difficulty: "hard",
    seconds: 7,
    maxErrors: 10,
    passPercent: 70,
    goldPerQuestion: 17,
    survivable: true,
  },
  nightmare: {
    id: "nightmare",
    section: "emperor",
    label: "NIGHTMARE",
    statKey: "nightmare",
    lessons: { min: 5, max: 5 },
    questions: { min: 35, max: 50 },
    difficulty: "nightmare",
    seconds: 5,
    maxErrors: 8,
    passPercent: 85,
    goldPerQuestion: 25,
    survivable: false,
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

// ---------- lessons ----------
// A lesson can only be played once the student has studied at least this
// many of its chapters.
export const MIN_CHAPTERS_TO_PLAY = 1;

export const NOT_LEARNABLE_MESSAGE = "THIS LESSON IS NOT LEARNABLE";
export const NOT_AVAILABLE_MESSAGE = "THIS LESSON IS NOT AVAILABLE";
