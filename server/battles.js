import { randomUUID } from "node:crypto";
import {
  DIFFICULTIES,
  GAME_MODES,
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

    const nameOf = new Map(lessons.map((lesson) => [lesson._id, lesson.name]));
    const battle = {
      _id: randomUUID(),
      userId: user._id,
      modeId: mode.id,
      lessonIds: ids,
      total: picked.length,
      createdAt: new Date(),
      finishedAt: null,
      result: null,
    };
    await col("battles").insertOne(battle);

    return {
      status: 201,
      body: {
        battleId: battle._id,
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
    const reward = rewardFor(mode, battle.total, outcome);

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

    return { body: { reward, result: outcome } };
  });
}
