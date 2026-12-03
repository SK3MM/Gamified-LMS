import enemyImage from "../assets/img/Enemy/Enemy1.png";
import { GAME_MODES } from "../../shared/gameRules.js";

// ---------------------------------------------------------------------------
// GAME MODE RULES
// ---------------------------------------------------------------------------
// The numbers (questions, timer, HP, pass %, gold) are in shared/gameRules.js,
// so the server and the game screen always agree. Only things that need an
// image or the browser live here.
// ---------------------------------------------------------------------------

export {
  GAME_MODES,
  SURVIVED_REWARD_RATE,
  neededCorrect,
  pickQuestionCount,
  rewardFor,
} from "../../shared/gameRules.js";

// Leaving a match through QUIT counts as a defeat (no reward).
export const QUIT_COUNTS_AS_LOSS = true;

export const ENEMY = { name: "WRAITH", image: enemyImage };

// /play/<section>/start  (+ ?mode=critical|nightmare for the Emperor)
export function resolveMode(sectionId, modeParam) {
  if (sectionId === "emperor") {
    return modeParam === "critical" || modeParam === "nightmare"
      ? GAME_MODES[modeParam]
      : null;
  }
  return sectionId === "adventure" || sectionId === "daily-quest"
    ? GAME_MODES[sectionId]
    : null;
}
