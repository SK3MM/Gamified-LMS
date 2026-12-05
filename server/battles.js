import { randomUUID } from "node:crypto";
import {
  BEFORE_GAME_POTIONS,
  DIFFICULTIES,
  DOUBLE_COIN_FACTOR,
  GAME_MODES,
  IN_GAME_POTIONS,
  pickQuestionCount,
  rewardFor,
} from "../shared/gameRules.js";
import { shuffle } from "./ai.js";
import { col } from "./db.js";
import { HttpError } from "./http.js";
import { ensureQuiz, isPlayable } from "./lessons.js";

// ---------------------------------------------------------------------------
// BATTLES
// ---------------------------------------------------------------------------
// Starting a battle picks questions from the lessons' STORED quiz banks (mixed
// evenly when several lessons are chosen). The server remembers the battle, so
// the reward at the end is worked out here from the mode's rules, once per
// battle — the app only reports win / survived / lose.
// ---------------------------------------------------------------------------

const distance = (question, target) => Math.abs(DIFFICULTIES.indexOf(question.difficulty) - target);

// Closest to the wanted difficulty first, random within the same distance.
const byDifficulty = (list, target) =>
  shuffle(list).sort((a, b) => distance(a, target) - distance(b, target));

function pickQuestions({ lessons, bank, count, difficulty }) {
  const target = DIFFICULTIES.indexOf(difficulty);
  const perLesson = new Map(lessons.map((lesson) => [lesson._id, []]));
  for (const question of bank) perLesson.get(question.lessonId)?.push(question);

  // an even share per lesson; the remainder goes to random lessons
  const base = Math.floor(count / lessons.length);
  const extra = new Set(shuffle(lessons.map((lesson) => lesson._id)).slice(0, count - base * lessons.length));

  const chosen = [];
  const leftovers = [];
  for (const lesson of lessons) {
    const ordered = byDifficulty(perLesson.get(lesson._id), target);
    const share = base + (extra.has(lesson._id) ? 1 : 0);
    chosen.push(...ordered.slice(0, share));
    leftovers.push(...ordered.slice(share));
  }

  // a lesson with a small bank is topped up from the others
  if (chosen.length < count) chosen.push(...byDifficulty(leftovers, target).slice(0, count - chosen.length));

  return shuffle(chosen).slice(0, count);
}

// ---------- potions ----------
// Takes one potion from the player in a single update; false when none is left.
async function takePotion(userId, potionId) {
  const taken = await col("users").findOneAndUpdate(
    { _id: userId, [`potions.${potionId}`]: { $gte: 1 } },
    { $inc: { [`potions.${potionId}`]: -1 } },
    { returnDocument: "after" }
  );
  return Boolean(taken);
}

const giveBack = (userId, potionIds) =>
  potionIds.length === 0
    ? null
    : col("users").updateOne(
        { _id: userId },
        { $inc: Object.fromEntries(potionIds.map((id) => [`potions.${id}`, 1])) }
      );

const inventoryOf = async (userId) =>
  (await col("users").findOne({ _id: userId }, { projection: { potions: 1 } }))?.potions ?? {};

export default function battleRoutes(route) {
  route("POST", "/api/battles", { auth: true, maxBytes: 5_000 }, async ({ user, body }) => {
    const mode = GAME_MODES[String(body.modeId)];
    if (!mode) throw new HttpError(400, "BAD_MODE", "UNKNOWN MODE.");

    const ids = [...new Set(Array.isArray(body.lessonIds) ? body.lessonIds.map(String) : [])];
    if (ids.length < mode.lessons.min || ids.length > mode.lessons.max) {
      throw new HttpError(400, "BAD_LESSONS", "PICK THE RIGHT NUMBER OF LESSONS.");
    }

    const found = await col("lessons").find({ _id: { $in: ids }, userId: user._id }).toArray();
    if (found.length !== ids.length) throw new HttpError(404, "NOT_FOUND", "LESSON NOT FOUND.");
    const lessons = ids.map((id) => found.find((lesson) => lesson._id === id));

    // a lesson that has not been studied (1+ chapter) cannot be played
    if (!lessons.every(isPlayable)) {
      throw new HttpError(403, "NOT_PLAYABLE", "STUDY AT LEAST 1 CHAPTER OF EACH LESSON FIRST.");
    }

    // normally the bank is already stored; if not, wait for the AI to finish it
    const ready = await Promise.all(lessons.map(ensureQuiz));
    if (!ready.every(Boolean)) {
      throw new HttpError(503, "QUIZ_NOT_READY", "THE QUESTIONS ARE NOT READY. TRY AGAIN IN A MOMENT.");
    }

    const bank = await col("questions").find({ lessonId: { $in: ids } }).toArray();
    const picked = pickQuestions({
      lessons,
      bank,
      count: pickQuestionCount(mode),
      difficulty: mode.difficulty,
    });
    if (picked.length === 0) {
      throw new HttpError(503, "QUIZ_NOT_READY", "THE QUESTIONS ARE NOT READY. TRY AGAIN IN A MOMENT.");
    }

    // Potions activated before the game (SECOND CHANCE, DOUBLE COIN). None in
    // NIGHTMARE. They are taken from the player here; whatever is not used up
    // is given back when the battle ends.
    const wanted = mode.potions
      ? [...new Set(Array.isArray(body.potions) ? body.potions.map(String) : [])].filter((id) =>
          BEFORE_GAME_POTIONS.includes(id)
        )
      : [];
    const armed = [];
    for (const id of wanted) {
      if (await takePotion(user._id, id)) {
        armed.push(id);
        continue;
      }
      await giveBack(user._id, armed);
      throw new HttpError(409, "NO_POTION", "YOU DO NOT HAVE THAT POTION.");
    }

    const nameOf = new Map(lessons.map((lesson) => [lesson._id, lesson.name]));
    const battle = {
      _id: randomUUID(),
      userId: user._id,
      modeId: mode.id,
      lessonIds: ids,
      total: picked.length,
      potions: armed,
      secondChanceUsed: false,
      createdAt: new Date(),
      finishedAt: null,
      result: null,
    };
    await col("battles").insertOne(battle);

    return {
      status: 201,
      body: {
        battleId: battle._id,
        potions: armed, // what is active in this battle
        inventory: await inventoryOf(user._id), // what the player still carries
        questions: picked.map((question) => ({
          id: question._id,
          lessonName: nameOf.get(question.lessonId),
          type: question.type,
          prompt: question.prompt,
          choices: question.choices,
          answerIndex: question.answerIndex,
        })),
      },
    };
  });

  // The match is over: records it on the lesson and pays the gold (once).
  route("POST", "/api/battles/:id/finish", { auth: true, maxBytes: 1_000 }, async ({ user, params, body }) => {
    const result = String(body.result ?? "");
    if (!["win", "survived", "lose"].includes(result)) {
      throw new HttpError(400, "BAD_RESULT", "BAD REQUEST.");
    }

    const battle = await col("battles").findOneAndUpdate(
      { _id: params.id, userId: user._id, finishedAt: null },
      { $set: { finishedAt: new Date(), result } },
      { returnDocument: "after" }
    );

    if (!battle) {
      const existing = await col("battles").findOne({ _id: params.id, userId: user._id });
      if (!existing) throw new HttpError(404, "NOT_FOUND", "BATTLE NOT FOUND.");
      return { body: { reward: 0, alreadyFinished: true } }; // paid the first time
    }

    const mode = GAME_MODES[battle.modeId];
    const outcome = result === "survived" && !mode.survivable ? "lose" : result;
    let reward = rewardFor(mode, battle.total, outcome);

    // DOUBLE COIN doubles the gold earned; if nothing was earned it is not spent.
    // SECOND CHANCE that was never needed is not spent either.
    const armed = battle.potions ?? [];
    const refund = [];
    const doubled = armed.includes("double-coin-potion") && reward > 0;
    if (doubled) reward *= DOUBLE_COIN_FACTOR;
    else if (armed.includes("double-coin-potion")) refund.push("double-coin-potion");
    if (armed.includes("second-chance") && !battle.secondChanceUsed) refund.push("second-chance");
    await giveBack(user._id, refund);

    // a battle counts as one match, for the first lesson of the battle
    await col("lessons").updateOne(
      { _id: battle.lessonIds[0], userId: user._id },
      {
        $inc: {
          [`stats.${mode.statKey}.played`]: 1,
          [`stats.${mode.statKey}.wins`]: outcome === "win" ? 1 : 0,
        },
      }
    );
    if (reward > 0) await col("users").updateOne({ _id: user._id }, { $inc: { gold: reward } });

    return { body: { reward, result: outcome, doubled } };
  });

  // A potion is used during a battle.
  //   second-chance — the player was defeated mid quiz and is revived (once)
  //   freeze / wisdom — taken from the player's potions
  route("POST", "/api/battles/:id/potion", { auth: true, maxBytes: 1_000 }, async ({ user, params, body }) => {
    const potionId = String(body.potionId ?? "");

    const battle = await col("battles").findOne({ _id: params.id, userId: user._id, finishedAt: null });
    if (!battle) throw new HttpError(404, "NOT_FOUND", "BATTLE NOT FOUND.");
    if (!GAME_MODES[battle.modeId]?.potions) {
      throw new HttpError(403, "NO_POTIONS_HERE", "NO POTIONS CAN BE USED IN THIS MODE.");
    }

    if (potionId === "second-chance") {
      const marked = await col("battles").updateOne(
        { _id: battle._id, potions: "second-chance", secondChanceUsed: { $ne: true } },
        { $set: { secondChanceUsed: true } }
      );
      if (marked.modifiedCount !== 1) throw new HttpError(409, "NOT_ACTIVE", "SECOND CHANCE IS NOT ACTIVE.");
    } else if (IN_GAME_POTIONS.includes(potionId)) {
      if (!(await takePotion(user._id, potionId))) {
        throw new HttpError(409, "NO_POTION", "YOU DO NOT HAVE THAT POTION.");
      }
    } else {
      throw new HttpError(400, "BAD_POTION", "UNKNOWN POTION.");
    }

    return { body: { ok: true, inventory: await inventoryOf(user._id) } };
  });
}
