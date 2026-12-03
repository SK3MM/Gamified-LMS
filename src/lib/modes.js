// ---------------------------------------------------------------------------
// MODE RULES (Adventure / Daily Quest / Emperor)
// ---------------------------------------------------------------------------
// Everything that decides what is unlocked, and which lessons the Daily
// Quest picks, lives here. Only lessons the player has started studying
// (1+ chapter) count. Small per-device bits (today's Daily Quest, NIGHTMARE
// cleared) are kept in localStorage.
// ---------------------------------------------------------------------------

// EMPEROR — CRITICAL (the weekly boss)
export const CRITICAL_MIN_LESSONS = 3;
// Days after the first lesson was added before CRITICAL opens ("until the week").
export const CRITICAL_UNLOCK_DAYS = 7;

// EMPEROR — NIGHTMARE
export const NIGHTMARE_MIN_LESSONS = 5;

// DAILY QUEST — at most this many lessons per day
export const DAILY_LESSON_COUNT = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "S"}`;

// ---------- Emperor ----------

// What a lock reads like. `all` = every lesson still being studied, `playable`
// = those with 1+ chapter studied. Missing lessons must first be ADDED; lessons
// that exist but were never opened must be STUDIED.
function lessonsNeeded(need, all, playable) {
  if (playable.length >= need) return null;
  if (all.length < need) return `ADD ${plural(need - all.length, "MORE LESSON")}`;
  return `STUDY ${plural(need - playable.length, "MORE LESSON")}`;
}

// -> { locked, reason }
export function criticalStatus(playable, now = Date.now(), all = playable) {
  const missing = lessonsNeeded(CRITICAL_MIN_LESSONS, all, playable);
  if (missing) return { locked: true, reason: missing };

  const firstAdded = Math.min(
    ...all.map((topic) => new Date(topic.createdAt).getTime() || now)
  );
  const unlockAt = firstAdded + CRITICAL_UNLOCK_DAYS * DAY_MS;

  if (now < unlockAt) {
    const daysLeft = Math.ceil((unlockAt - now) / DAY_MS);
    return { locked: true, reason: `OPENS IN ${plural(daysLeft, "DAY")}` };
  }

  return { locked: false, reason: "" };
}

// NIGHTMARE is repeatable only until it has been won.
export function nightmareStatus(playable, cleared, all = playable) {
  if (cleared) return { locked: true, reason: "CLEARED" };

  const missing = lessonsNeeded(NIGHTMARE_MIN_LESSONS, all, playable);
  if (missing) return { locked: true, reason: missing };

  return { locked: false, reason: "" };
}

const clearedKey = (userId) => `unform:nightmare-cleared:${userId}`;

export function readNightmareCleared(userId) {
  try {
    return localStorage.getItem(clearedKey(userId)) === "1";
  } catch {
    return false;
  }
}

// Call this when the player wins NIGHTMARE (gameplay comes later).
export function markNightmareCleared(userId) {
  try {
    localStorage.setItem(clearedKey(userId), "1");
  } catch {
    /* storage unavailable — nothing to do */
  }
}

// ---------- Daily Quest ----------

const pad = (value) => String(value).padStart(2, "0");

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Small seeded random generator, so a day's shuffle is repeatable.
function seededRandom(seedText) {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    seed ^= seedText.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The lessons of today's Daily Quest: a random 3 (or fewer) of the player's
// playable lessons, chosen once per day and then fixed until tomorrow.
export function getDailyTopicIds(userId, topics) {
  const existing = topics.map((topic) => topic.id);
  const today = todayKey();
  const key = `unform:daily:${userId}`;

  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.date === today && Array.isArray(saved.ids)) {
      const ids = saved.ids.filter((id) => existing.includes(id));
      if (ids.length > 0 || existing.length === 0) return ids;
    }
  } catch {
    /* fall through and pick again */
  }

  const random = seededRandom(`${userId}:${today}`);
  const pool = [...existing];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const ids = pool.slice(0, DAILY_LESSON_COUNT);

  try {
    localStorage.setItem(key, JSON.stringify({ date: today, ids }));
  } catch {
    /* still fine for this session */
  }

  return ids;
}
