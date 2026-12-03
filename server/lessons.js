import { randomUUID } from "node:crypto";
import {
  MIN_CHAPTERS_TO_PLAY,
  NOT_AVAILABLE_MESSAGE,
  NOT_LEARNABLE_MESSAGE,
} from "../shared/gameRules.js";
import { AiError, buildLesson, generateQuestions, lessonText } from "./ai.js";
import { col } from "./db.js";
import { HttpError, rateLimit } from "./http.js";

// ---------------------------------------------------------------------------
// LESSONS + the stored quiz bank
// ---------------------------------------------------------------------------
// A new lesson is scanned by the AI (is it learnable? make it easy to
// understand, split into chapters). Right after it is saved, the AI writes the
// lesson's quiz questions IN THE BACKGROUND and they are stored in the
// `questions` collection. Playing never uses them up; they are only removed
// when the lesson itself is deleted.
// ---------------------------------------------------------------------------

const MAX_LESSONS_PER_PLAYER = 40;
const MAX_TEXT_CHARS = 200_000;
const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const LESSON_BODY_BYTES = 16 * 1024 * 1024; // a 10 MB PDF is ~13.4 MB as base64

const FINISHED_KEEP_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

// quiz bank size: PER_TIER questions for each of the 4 difficulties
const PER_TIER = 12;
const MIN_BANK = 16; // fewer than this and the bank counts as failed
const RETRY_AFTER_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 3;

const STAT_KEYS = ["adventure", "daily-quest", "critical", "nightmare"];
const emptyStats = () => Object.fromEntries(STAT_KEYS.map((key) => [key, { played: 0, wins: 0 }]));

export const isPlayable = (lesson) =>
  !lesson.finishedAt && (lesson.doneChapters?.length ?? 0) >= MIN_CHAPTERS_TO_PLAY;

// ---------- what the app gets ----------
function summarize(lesson) {
  return {
    id: lesson._id,
    name: lesson.name,
    source: lesson.source,
    description: lesson.description ?? "",
    fileName: lesson.fileName ?? null,
    level: lesson.level,
    summary: lesson.summary ?? "",
    progress: lesson.progress ?? 0,
    doneChapters: lesson.doneChapters ?? [],
    chapters: (lesson.chapters ?? []).map((chapter) => ({ id: chapter._id ?? chapter.id, title: chapter.title })),
    stats: { ...emptyStats(), ...(lesson.stats ?? {}) },
    quizStatus: lesson.quiz?.status ?? "pending",
    playable: isPlayable(lesson),
    purged: Boolean(lesson.purged),
    createdAt: lesson.createdAt,
    finishedAt: lesson.finishedAt ?? null,
  };
}

const detail = (lesson) => ({
  ...summarize(lesson),
  chapters: (lesson.chapters ?? []).map((chapter) => ({
    id: chapter.id,
    title: chapter.title,
    content: chapter.content,
    keyPoints: chapter.keyPoints ?? [],
  })),
});

// ---------- the quiz bank ----------
const inflight = new Map(); // lessonId -> Promise<boolean>

async function runQuizGeneration(lessonId) {
  const lessons = col("lessons");
  const lesson = await lessons.findOne({ _id: lessonId });
  if (!lesson || !lesson.chapters?.length) return false;

  await lessons.updateOne(
    { _id: lessonId },
    { $set: { "quiz.status": "pending", "quiz.updatedAt": new Date() }, $inc: { "quiz.attempts": 1 } }
  );

  try {
    const text = lessonText(lesson).slice(0, 16_000);
    const base = { lessonName: lesson.name, text, level: lesson.level, perTier: PER_TIER };

    // two calls in parallel: smaller answers, faster, and one can fail alone
    const settled = await Promise.allSettled([
      generateQuestions({ ...base, tiers: ["easy", "normal"] }),
      generateQuestions({ ...base, tiers: ["hard", "nightmare"] }),
    ]);

    const seen = new Set();
    const questions = settled
      .flatMap((outcome) => (outcome.status === "fulfilled" ? outcome.value : []))
      .filter((q) => {
        const key = q.prompt.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    if (questions.length < MIN_BANK) {
      const why = settled.find((outcome) => outcome.status === "rejected")?.reason?.message;
      throw new Error(why || `only ${questions.length} usable questions`);
    }

    await col("questions").deleteMany({ lessonId });
    await col("questions").insertMany(
      questions.map((q) => ({ _id: randomUUID(), lessonId, userId: lesson.userId, ...q, createdAt: new Date() }))
    );

    // the lesson may have been deleted while the AI was writing
    if (!(await lessons.findOne({ _id: lessonId }))) {
      await col("questions").deleteMany({ lessonId });
      return false;
    }

    await lessons.updateOne(
      { _id: lessonId },
      { $set: { "quiz.status": "ready", "quiz.count": questions.length, "quiz.updatedAt": new Date() } }
    );
    return true;
  } catch (error) {
    console.error(`Quiz generation failed for lesson ${lessonId}:`, error.message);
    await lessons.updateOne(
      { _id: lessonId },
      { $set: { "quiz.status": "failed", "quiz.updatedAt": new Date() } }
    );
    return false;
  }
}

// Starts (or joins) the generation for a lesson. Resolves true when the bank is ready.
export function startQuiz(lessonId) {
  if (inflight.has(lessonId)) return inflight.get(lessonId);
  const job = runQuizGeneration(lessonId).finally(() => inflight.delete(lessonId));
  inflight.set(lessonId, job);
  return job;
}

// Used when a battle starts: ready lessons pass at once, others are awaited.
export async function ensureQuiz(lesson) {
  if (lesson.quiz?.status === "ready") return true;
  return startQuiz(lesson._id);
}

// Lessons whose bank never finished (server restarted, AI was down) are retried
// quietly, a few times, when the player's library is loaded.
function retryStaleQuizzes(lessons) {
  const now = Date.now();
  for (const lesson of lessons) {
    const quiz = lesson.quiz ?? {};
    const stale =
      quiz.status !== "ready" &&
      (quiz.attempts ?? 0) < MAX_ATTEMPTS &&
      now - new Date(quiz.updatedAt ?? 0).getTime() > RETRY_AFTER_MS &&
      lesson.chapters?.length &&
      !inflight.has(lesson._id);
    if (stale) startQuiz(lesson._id);
  }
}

// Finished lessons lose their text after FINISHED_KEEP_DAYS (name, stats and
// the stored questions stay).
async function purgeExpired(userId) {
  const cutoff = new Date(Date.now() - FINISHED_KEEP_DAYS * DAY_MS);
  const expired = await col("lessons").find({ userId, finishedAt: { $lt: cutoff }, purged: { $ne: true } }).toArray();
  for (const lesson of expired) {
    await col("lessons").updateOne(
      { _id: lesson._id },
      { $set: { chapters: [], summary: "", description: "", purged: true } }
    );
    lesson.chapters = [];
    lesson.purged = true;
  }
}

// ---------- input checks for a new lesson ----------
function readNewLesson(body) {
  const name = String(body.name ?? "").trim();
  const description = String(body.description ?? "").trim().slice(0, 500);
  const source = body.source === "upload" ? "upload" : "created";

  if (name.length < 2) throw new HttpError(400, "BAD_NAME", "GIVE YOUR TOPIC A NAME.");
  if (name.length > 40) throw new HttpError(400, "BAD_NAME", "THE TOPIC NAME IS TOO LONG.");

  const lesson = { name, description, source, fileName: null, text: null, pdfBase64: null };
  if (source === "created") return lesson;

  const fileName = String(body.fileName ?? "").trim().slice(0, 200);
  const extension = fileName.split(".").pop().toLowerCase();
  if (!fileName || !["pdf", "txt"].includes(extension)) {
    throw new HttpError(400, "BAD_FILE", "ONLY PDF OR TXT FILES ARE ACCEPTED.");
  }
  lesson.fileName = fileName;

  if (extension === "txt") {
    const text = String(body.text ?? "").replace(/\r\n/g, "\n").trim().slice(0, MAX_TEXT_CHARS);
    if (!text) throw new HttpError(422, "NOT_AVAILABLE", NOT_AVAILABLE_MESSAGE, { reason: "The file is empty." });
    lesson.text = text;
    return lesson;
  }

  const base64 = String(body.pdfBase64 ?? "");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0 || bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new HttpError(400, "BAD_FILE", "THAT FILE IS NOT A READABLE PDF.");
  }
  if (bytes.length > MAX_PDF_BYTES) throw new HttpError(413, "TOO_LARGE", "THE PDF IS TOO LARGE (10 MB MAX).");
  lesson.pdfBase64 = base64;
  return lesson;
}

// ---------- routes ----------
export default function lessonRoutes(route) {
  // All of the player's lessons (chapters as titles only).
  route("GET", "/api/lessons", { auth: true }, async ({ user }) => {
    await purgeExpired(user._id);
    const lessons = await col("lessons").find({ userId: user._id }).toArray();
    lessons.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    retryStaleQuizzes(lessons);
    return { body: { userId: user._id, lessons: lessons.map(summarize) } };
  });

  // One lesson with the full text of its chapters.
  route("GET", "/api/lessons/:id", { auth: true }, async ({ user, params }) => {
    const lesson = await col("lessons").findOne({ _id: params.id, userId: user._id });
    if (!lesson) throw new HttpError(404, "NOT_FOUND", "LESSON NOT FOUND.");
    return { body: { lesson: detail(lesson) } };
  });

  // Create or upload a lesson.
  route("POST", "/api/lessons", { auth: true, maxBytes: LESSON_BODY_BYTES }, async ({ user, body }) => {
    const input = readNewLesson(body);

    if (!rateLimit(`lesson:${user._id}`, 15, 60 * 60 * 1000)) {
      throw new HttpError(429, "RATE_LIMITED", "SLOW DOWN — TRY AGAIN IN A WHILE.");
    }
    if ((await col("lessons").countDocuments({ userId: user._id })) >= MAX_LESSONS_PER_PLAYER) {
      throw new HttpError(409, "LIBRARY_FULL", "YOUR LIBRARY IS FULL. DELETE A LESSON FIRST.");
    }

    let built;
    try {
      built = await buildLesson({ ...input, level: user.educationLevel });
    } catch (error) {
      if (!(error instanceof AiError)) throw error;
      console.error("Lesson build failed:", error.code, error.message);
      throw new HttpError(
        503,
        "AI_UNAVAILABLE",
        error.code === "NO_KEY"
          ? "THE AI IS NOT SET UP YET."
          : "THE AI IS BUSY. TRY AGAIN IN A MOMENT."
      );
    }

    if (built.verdict === "not_learnable") {
      throw new HttpError(422, "NOT_LEARNABLE", NOT_LEARNABLE_MESSAGE, { reason: built.reason });
    }
    if (built.verdict === "not_available") {
      throw new HttpError(422, "NOT_AVAILABLE", NOT_AVAILABLE_MESSAGE, { reason: built.reason });
    }

    const lesson = {
      _id: randomUUID(),
      userId: user._id,
      name: input.name,
      source: input.source,
      description: input.description,
      fileName: input.fileName,
      level: user.educationLevel,
      summary: built.summary,
      chapters: built.chapters,
      doneChapters: [],
      progress: 0,
      stats: emptyStats(),
      quiz: { status: "pending", count: 0, attempts: 0, updatedAt: new Date(0) },
      createdAt: new Date(),
      finishedAt: null,
      purged: false,
    };
    await col("lessons").insertOne(lesson);

    // The questions are written now, before the player ever battles with it.
    startQuiz(lesson._id);

    return { status: 201, body: { lesson: summarize(lesson) } };
  });

  // Deleting a lesson is the only thing that removes its stored questions.
  route("DELETE", "/api/lessons/:id", { auth: true }, async ({ user, params }) => {
    const lesson = await col("lessons").findOne({ _id: params.id, userId: user._id });
    if (!lesson) throw new HttpError(404, "NOT_FOUND", "LESSON NOT FOUND.");

    await col("lessons").deleteOne({ _id: lesson._id });
    await col("questions").deleteMany({ lessonId: lesson._id });
    return { body: { ok: true } };
  });

  // FINISHED at the bottom of a chapter.
  route("POST", "/api/lessons/:id/chapters/:chapterId/complete", { auth: true, maxBytes: 1000 }, async ({ user, params }) => {
    const lesson = await col("lessons").findOne({ _id: params.id, userId: user._id });
    if (!lesson || !lesson.chapters?.some((chapter) => chapter.id === params.chapterId)) {
      throw new HttpError(404, "NOT_FOUND", "CHAPTER NOT FOUND.");
    }

    const done = [...new Set([...(lesson.doneChapters ?? []), params.chapterId])];
    const finished = done.length >= lesson.chapters.length;
    const finishedAt = finished ? (lesson.finishedAt ?? new Date()) : null;
    const progress = finished ? 100 : Math.round((done.length / lesson.chapters.length) * 100);

    await col("lessons").updateOne(
      { _id: lesson._id },
      { $set: { doneChapters: done, progress, finishedAt } }
    );

    const updated = { ...lesson, doneChapters: done, progress, finishedAt };
    return { body: { lesson: summarize(updated), finished } };
  });
}
