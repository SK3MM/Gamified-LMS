import { randomUUID } from "node:crypto";
import {
  MIN_CHAPTERS_TO_PLAY,
  NOT_AVAILABLE_MESSAGE,
  NOT_LEARNABLE_MESSAGE,
} from "../shared/gameRules.js";
import { AiError, generateChapter, generateQuestions, planLesson } from "./ai.js";
import { col } from "./db.js";
import { addClient, hasClients, publish } from "./events.js";
import {
  DocumentError,
  SUPPORTED_EXTENSIONS,
  docxToText,
  plainToText,
  pptxToText,
} from "./extract.js";
import { HttpError, rateLimit } from "./http.js";

// ---------------------------------------------------------------------------
// LESSONS — planned once, then built and published chapter by chapter
// ---------------------------------------------------------------------------
// 1. POST /api/lessons reads the uploaded file and asks the AI for a PLAN only:
//    is it learnable, what is the course about, and which chapters does it have
//    (titles + the points each must teach). That short answer is fast, so the
//    lesson appears in the Library almost at once.
// 2. A background job then writes ONE chapter at a time, from the slice of the
//    source that belongs to that chapter. Every chapter is checked against hard
//    completion rules (length, paragraphs, key points, every planned point
//    actually taught). Only a chapter that passes is saved and published.
// 3. Right after a chapter is published, its quiz questions are written in the
//    background; the next chapter is written meanwhile. A chapter never waits
//    for the whole course to be finished.
// 4. Chapters unlock one by one: chapter N+1 opens only after the student has
//    pressed FINISHED on chapter N.
// 5. /api/lessons/events streams the fresh lesson list, so the Library and the
//    Study page update themselves while the AI works.
// ---------------------------------------------------------------------------

const MAX_LESSONS_PER_PLAYER = 40;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const LESSON_BODY_BYTES = 20 * 1024 * 1024; // a 10 MB file is ~13.4 MB as base64

const FINISHED_KEEP_DAYS = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

// quiz bank: PER_TIER questions for each of the 4 difficulties, per chapter
const PER_TIER = 8;
const MIN_CHAPTER_BANK = 8; // fewer than this and the chapter's bank counts as failed
const MAX_CHAPTER_ATTEMPTS = 3; // how often the AI may rewrite one chapter
const MAX_QUIZ_ATTEMPTS = 3;
const RETRY_AFTER_MS = 2 * 60 * 1000;

const STAT_KEYS = ["adventure", "daily-quest", "critical", "nightmare"];
const emptyStats = () => Object.fromEntries(STAT_KEYS.map((key) => [key, { played: 0, wins: 0 }]));

const chapterId = (chapter) => chapter.id ?? chapter._id;
const chapterState = (chapter) => chapter.status ?? "ready"; // older lessons have no status
const publishedChapters = (lesson) => (lesson.chapters ?? []).filter((c) => chapterState(c) === "ready");

export const isPlayable = (lesson) =>
  !lesson.finishedAt && (lesson.doneChapters?.length ?? 0) >= MIN_CHAPTERS_TO_PLAY;

// ---------- what the app gets ----------
// A chapter is readable only when the AI finished it AND the student finished
// the chapter before it. The text of a locked chapter never leaves the server.
function chapterViews(lesson) {
  const list = lesson.chapters ?? [];
  const done = new Set(lesson.doneChapters ?? []);

  return list.map((chapter, index) => {
    const status = chapterState(chapter);
    const id = chapterId(chapter);
    const previousDone = index === 0 || done.has(chapterId(list[index - 1]));

    return {
      id,
      title: chapter.title,
      status,
      available: status === "ready",
      unlocked: status === "ready" && previousDone,
      done: done.has(id),
      quizStatus: chapter.quiz?.status ?? "pending",
      error: chapter.error ?? null,
    };
  });
}

function summarize(lesson) {
  const chapters = chapterViews(lesson);
  return {
    id: lesson._id,
    name: lesson.name,
    source: lesson.source,
    description: lesson.description ?? "",
    fileName: lesson.fileName ?? null,
    level: lesson.level,
    summary: lesson.summary ?? "",
    status: lesson.status ?? "ready",
    statusMessage: lesson.statusMessage ?? "",
    progress: lesson.progress ?? 0,
    doneChapters: lesson.doneChapters ?? [],
    chapters,
    stats: { ...emptyStats(), ...(lesson.stats ?? {}) },
    quizStatus: lesson.quiz?.status ?? "pending",
    playable: isPlayable(lesson),
    purged: Boolean(lesson.purged),
    createdAt: lesson.createdAt,
    finishedAt: lesson.finishedAt ?? null,
  };
}

const detail = (lesson) => {
  const views = chapterViews(lesson);
  return {
    ...summarize(lesson),
    chapters: views.map((view, index) => {
      const chapter = lesson.chapters[index];
      return {
        ...view,
<<<<<<< HEAD
        // what a chapter is made of (older chapters only have content + keyPoints)
        intro: view.unlocked ? (chapter.intro ?? "") : "",
        objectives: view.unlocked ? (chapter.objectives ?? []) : [],
        content: view.unlocked ? (chapter.content ?? "") : "",
        extras: view.unlocked ? (chapter.extras ?? []) : [],
        check: view.unlocked ? (chapter.check ?? []) : [],
        summary: view.unlocked ? (chapter.summary ?? "") : "",
        keyPoints: view.unlocked ? (chapter.keyPoints ?? []) : [],
        terms: view.unlocked ? (chapter.terms ?? []) : [],
=======
        content: view.unlocked ? (chapter.content ?? "") : "",
        keyPoints: view.unlocked ? (chapter.keyPoints ?? []) : [],
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
      };
    }),
  };
};

// ---------- loading + telling the app ----------
async function loadLessons(userId) {
  const lessons = await col("lessons").find({ userId }).toArray();
  lessons.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  return lessons;
}

// Pushes the player's fresh lesson list down any open SSE connection.
async function pushLesson(userId) {
  if (!hasClients(userId)) return;
  const lessons = await loadLessons(userId);
  publish(userId, { type: "lessons", lessons: lessons.map(summarize) });
}

function setChapter(lessonId, index, fields) {
  const update = {};
  for (const [key, value] of Object.entries(fields)) update[`chapters.${index}.${key}`] = value;
  return col("lessons").updateOne({ _id: lessonId }, { $set: update });
}

const setLessonStatus = (lessonId, status, statusMessage) =>
  col("lessons").updateOne(
    { _id: lessonId },
    { $set: { status, statusMessage, statusUpdatedAt: new Date() } }
  );

const cleanReason = (text) =>
  String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160)
    .toUpperCase();

// ---------- the quiz bank (one bank per chapter) ----------
const quizJobs = new Map(); // `${lessonId}:${index}` -> Promise<boolean>

async function refreshLessonQuiz(lessonId) {
  const lesson = await col("lessons").findOne({ _id: lessonId });
  if (!lesson) return;

  const ready = publishedChapters(lesson);
  const count = ready.reduce((sum, chapter) => sum + (chapter.quiz?.count ?? 0), 0);
  const allReady = ready.length > 0 && ready.every((chapter) => chapter.quiz?.status === "ready");

  await col("lessons").updateOne(
    { _id: lessonId },
    {
      $set: {
        "quiz.status": allReady ? "ready" : "pending",
        "quiz.count": count,
        "quiz.updatedAt": new Date(),
      },
    }
  );
}

async function runChapterQuiz(lessonId, index) {
  const lessons = col("lessons");
  const lesson = await lessons.findOne({ _id: lessonId });
  if (!lesson) return false;

  const chapter = lesson.chapters?.[index];
  if (!chapter || chapterState(chapter) !== "ready") return false;
  const id = chapterId(chapter);

  await col("lessons").updateOne(
    { _id: lessonId },
    {
      $set: { [`chapters.${index}.quiz.status`]: "pending", [`chapters.${index}.quiz.updatedAt`]: new Date() },
      $inc: { [`chapters.${index}.quiz.attempts`]: 1 },
    }
  );
  await refreshLessonQuiz(lessonId);

  try {
    // questions come from the chapter that was just saved, on its own
    const text = [chapter.title, chapter.content, ...(chapter.keyPoints ?? []).map((point) => `- ${point}`)]
      .join("\n")
      .slice(0, 14_000);

    const base = {
      lessonName: lesson.name,
      chapterTitle: chapter.title,
      text,
      level: lesson.level,
      perTier: PER_TIER,
    };

    // two calls in parallel: smaller answers, faster, and one can fail alone
    const settled = await Promise.allSettled([
      generateQuestions({ ...base, tiers: ["easy", "normal"] }),
      generateQuestions({ ...base, tiers: ["hard", "nightmare"] }),
    ]);

    const seen = new Set();
    const questions = settled
      .flatMap((outcome) => (outcome.status === "fulfilled" ? outcome.value : []))
      .filter((question) => {
        const key = question.prompt.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    if (questions.length < MIN_CHAPTER_BANK) {
      const why = settled.find((outcome) => outcome.status === "rejected")?.reason?.message;
      throw new Error(why || `only ${questions.length} usable questions`);
    }

    await col("questions").deleteMany({ lessonId, chapterId: id });
    await col("questions").insertMany(
      questions.map((question) => ({
        _id: randomUUID(),
        lessonId,
        chapterId: id,
        userId: lesson.userId,
        ...question,
        createdAt: new Date(),
      }))
    );

    // the lesson may have been deleted while the AI was writing
    if (!(await lessons.findOne({ _id: lessonId }))) {
      await col("questions").deleteMany({ lessonId });
      return false;
    }

    await setChapter(lessonId, index, {
      "quiz.status": "ready",
      "quiz.count": questions.length,
      "quiz.updatedAt": new Date(),
    });
    await refreshLessonQuiz(lessonId);
    await pushLesson(lesson.userId);
    return true;
  } catch (error) {
    console.error(`Quiz generation failed for chapter ${index + 1} of ${lessonId}:`, error.message);
    await setChapter(lessonId, index, { "quiz.status": "failed", "quiz.updatedAt": new Date() });
    await refreshLessonQuiz(lessonId);
    await pushLesson(lesson.userId);
    return false;
  }
}

function startChapterQuiz(lessonId, index) {
  const key = `${lessonId}:${index}`;
  if (quizJobs.has(key)) return quizJobs.get(key);
  const job = runChapterQuiz(lessonId, index).finally(() => quizJobs.delete(key));
  quizJobs.set(key, job);
  return job;
}

// Used when a battle starts: ready lessons pass at once, others are awaited.
export async function ensureQuiz(lesson) {
  const missing = (lesson.chapters ?? [])
    .map((chapter, index) => ({ chapter, index }))
    .filter(({ chapter }) => chapterState(chapter) === "ready" && chapter.quiz?.status !== "ready");

  if (missing.length === 0) return true;
  // an older lesson already has a lesson-wide bank that was stored before
  if (lesson.quiz?.status === "ready" && missing.every(({ chapter }) => !chapter.quiz)) return true;

  for (const { index } of missing) await startChapterQuiz(lesson._id, index);
  return (await col("questions").countDocuments({ lessonId: lesson._id })) > 0;
}

// ---------- the chapter builder ----------
const pipelines = new Map(); // lessonId -> Promise

async function writeChapter(lessonId, index) {
  const lessons = col("lessons");
  const lesson = await lessons.findOne({ _id: lessonId });
  if (!lesson) return false;

  const chapter = lesson.chapters?.[index];
  if (!chapter) return false;
  if (chapterState(chapter) === "ready") return true;

  const source = await col("lessonSources").findOne({ _id: lessonId });
  if (!source) {
    await setChapter(lessonId, index, { status: "failed", error: "THE UPLOADED FILE IS GONE." });
    return false;
  }

  await setChapter(lessonId, index, {
    status: "writing",
    error: null,
    attempts: (chapter.attempts ?? 0) + 1,
  });
  await setLessonStatus(lessonId, "building", `WRITING CHAPTER ${index + 1}`);
  await pushLesson(lesson.userId);

  try {
    const built = await generateChapter({
      lessonName: lesson.name,
      level: lesson.level,
      chapterTitle: chapter.title,
      points: chapter.points ?? [],
      index,
      total: lesson.chapters.length,
      previous: lesson.chapters.slice(0, index).map((item) => item.title),
      text: source.text ?? null,
      file: source.file ?? null,
    });

    // complete + validated -> saved and published straight away
    await setChapter(lessonId, index, {
      title: (built.title || chapter.title).toUpperCase().slice(0, 48),
<<<<<<< HEAD
      intro: built.intro,
      objectives: built.objectives,
      content: built.content,
      extras: built.extras,
      check: built.check,
      summary: built.summary,
      keyPoints: built.keyPoints,
      terms: built.terms,
=======
      content: built.content,
      keyPoints: built.keyPoints,
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
      status: "ready",
      error: null,
      publishedAt: new Date(),
    });

    await setLessonStatus(lessonId, "building", `CHAPTER ${index + 1} IS READY`);
    await pushLesson(lesson.userId);
    return true;
  } catch (error) {
    console.error(`Chapter ${index + 1} of ${lessonId} failed:`, error.message);
    const reason =
      error instanceof AiError && error.problems?.length
        ? error.problems[0]
        : "THIS CHAPTER COULD NOT BE FINISHED.";
    await setChapter(lessonId, index, { status: "failed", error: cleanReason(reason) });
    return false;
  }
}

async function finalizeLesson(lessonId) {
  const lesson = await col("lessons").findOne({ _id: lessonId });
  if (!lesson) return;

  const states = (lesson.chapters ?? []).map(chapterState);
  const failedAt = states.indexOf("failed");

  if (states.length > 0 && states.every((state) => state === "ready")) {
    await setLessonStatus(lessonId, "ready", "");
  } else if (failedAt !== -1) {
    await setLessonStatus(lessonId, "failed", `CHAPTER ${failedAt + 1} COULD NOT BE FINISHED`);
  } else {
    const next = states.findIndex((state) => state !== "ready");
    await setLessonStatus(lessonId, "building", `WRITING CHAPTER ${next + 1}`);
  }

  await pushLesson(lesson.userId);
}

async function runPipeline(lessonId) {
  const lesson = await col("lessons").findOne({ _id: lessonId });
  if (!lesson) return;

  for (let index = 0; index < lesson.chapters.length; index += 1) {
    const chapter = lesson.chapters[index];

    if (chapterState(chapter) === "ready") {
      if (chapter.quiz?.status !== "ready" && (chapter.quiz?.attempts ?? 0) < MAX_QUIZ_ATTEMPTS) {
        startChapterQuiz(lessonId, index);
      }
      continue;
    }

    if ((chapter.attempts ?? 0) >= MAX_CHAPTER_ATTEMPTS) break;

    const written = await writeChapter(lessonId, index);
    if (!written) break; // the next chapter cannot open before this one exists

    // the quiz of this chapter (and every other published one) runs separately
    startChapterQuiz(lessonId, index);
  }

  await finalizeLesson(lessonId);
}

function startPipeline(lessonId) {
  if (pipelines.has(lessonId)) return pipelines.get(lessonId);
  const job = runPipeline(lessonId)
    .catch((error) => console.error(`Lesson pipeline failed for ${lessonId}:`, error))
    .finally(() => pipelines.delete(lessonId));
  pipelines.set(lessonId, job);
  return job;
}

// A server restart (or a busy AI) can leave a chapter half done: quietly pick
// the work up again the next time the player's library is loaded.
function resumeBuilding(lessons) {
  const now = Date.now();

  for (const lesson of lessons) {
    if (pipelines.has(lesson._id)) continue;
    if ((lesson.status ?? "ready") === "ready") continue;

    const index = (lesson.chapters ?? []).findIndex((chapter) => chapterState(chapter) !== "ready");
    if (index === -1) continue;

    const chapter = lesson.chapters[index];
    if ((chapter.attempts ?? 0) >= MAX_CHAPTER_ATTEMPTS && chapterState(chapter) === "failed") continue;

    const lastChange = new Date(lesson.statusUpdatedAt ?? lesson.createdAt ?? 0).getTime();
    if (now - lastChange > RETRY_AFTER_MS) startPipeline(lesson._id);
  }
}

// Chapters whose quiz never finished are retried quietly, a few times.
function retryStaleQuizzes(lessons) {
  const now = Date.now();

  for (const lesson of lessons) {
    // an older lesson already has a lesson-wide bank: leave it alone
    if (lesson.quiz?.status === "ready" && (lesson.chapters ?? []).every((chapter) => !chapter.quiz)) continue;

    (lesson.chapters ?? []).forEach((chapter, index) => {
      const quiz = chapter.quiz ?? {};
      const stale =
        chapterState(chapter) === "ready" &&
        quiz.status !== "ready" &&
        (quiz.attempts ?? 0) < MAX_QUIZ_ATTEMPTS &&
        now - new Date(quiz.updatedAt ?? 0).getTime() > RETRY_AFTER_MS &&
        !quizJobs.has(`${lesson._id}:${index}`);
      if (stale) startChapterQuiz(lesson._id, index);
    });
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
    await col("lessonSources").deleteOne({ _id: lesson._id });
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

  const lesson = { name, description, source, fileName: null, text: null, file: null };
  if (source === "created") return lesson;

  const fileName = String(body.fileName ?? "").trim().slice(0, 200);
  const extension = fileName.split(".").pop().toLowerCase();
  if (!fileName || !SUPPORTED_EXTENSIONS.includes(extension)) {
    throw new HttpError(400, "BAD_FILE", "ONLY PDF, TXT, DOCX OR PPTX FILES ARE ACCEPTED.");
  }
  lesson.fileName = fileName;

  if (extension === "txt") {
    const text = plainToText(Buffer.from(String(body.text ?? ""), "utf8"));
    if (!text) throw new HttpError(422, "NOT_AVAILABLE", NOT_AVAILABLE_MESSAGE, { reason: "The file is empty." });
    lesson.text = text;
    return lesson;
  }

  const base64 = String(body.fileBase64 ?? body.pdfBase64 ?? "");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length === 0) throw new HttpError(400, "BAD_FILE", "THAT FILE COULD NOT BE READ.");
  if (bytes.length > MAX_FILE_BYTES) throw new HttpError(413, "TOO_LARGE", "THE FILE IS TOO LARGE (10 MB MAX).");

  if (extension === "pdf") {
    if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
      throw new HttpError(400, "BAD_FILE", "THAT FILE IS NOT A READABLE PDF.");
    }
    lesson.file = { mimeType: "application/pdf", data: base64, name: fileName };
    return lesson;
  }

  // DOCX / PPTX: the text is pulled out here, once, and reused for every
  // chapter — faster and cheaper than sending the whole file again each time.
  let text;
  try {
    text = extension === "docx" ? docxToText(bytes) : pptxToText(bytes);
  } catch (error) {
    if (error instanceof DocumentError) {
      throw new HttpError(422, "NOT_AVAILABLE", NOT_AVAILABLE_MESSAGE, { reason: "The file could not be read." });
    }
    throw error;
  }

  if (text.length < 40) {
    throw new HttpError(422, "NOT_AVAILABLE", NOT_AVAILABLE_MESSAGE, {
      reason: "There is no readable text in the file.",
    });
  }

  lesson.text = text;
  return lesson;
}

// ---------- routes ----------
export default function lessonRoutes(route) {
  // Live updates: every publish pushes the fresh lesson list (Server-Sent Events).
  route("GET", "/api/lessons/events", { auth: true }, async ({ user, req, res }) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 2000\n\n");

    addClient(user._id, req, res);

    const lessons = await loadLessons(user._id);
    resumeBuilding(lessons);
    retryStaleQuizzes(lessons);
    res.write(`data: ${JSON.stringify({ type: "lessons", lessons: lessons.map(summarize) })}\n\n`);

    return null; // the handler answered by itself
  });

  // All of the player's lessons (chapters as titles + status only).
  route("GET", "/api/lessons", { auth: true }, async ({ user }) => {
    await purgeExpired(user._id);
    const lessons = await loadLessons(user._id);
    resumeBuilding(lessons);
    retryStaleQuizzes(lessons);
    return { body: { userId: user._id, lessons: lessons.map(summarize) } };
  });

  // One lesson with the text of its chapters. A chapter that is still being
  // written, or that comes after a chapter the student has not finished, is
  // sent without its text.
  route("GET", "/api/lessons/:id", { auth: true }, async ({ user, params }) => {
    const lesson = await col("lessons").findOne({ _id: params.id, userId: user._id });
    if (!lesson) throw new HttpError(404, "NOT_FOUND", "LESSON NOT FOUND.");
    if ((lesson.status ?? "ready") !== "ready") startPipeline(lesson._id);
    return { body: { lesson: detail(lesson) } };
  });

  // Create or upload a lesson. The AI only writes the PLAN here, so the lesson
  // appears in the Library after a short wait; its chapters follow one by one.
  route("POST", "/api/lessons", { auth: true, maxBytes: LESSON_BODY_BYTES }, async ({ user, body }) => {
    const input = readNewLesson(body);

    if (!rateLimit(`lesson:${user._id}`, 15, 60 * 60 * 1000)) {
      throw new HttpError(429, "RATE_LIMITED", "SLOW DOWN — TRY AGAIN IN A WHILE.");
    }
    if ((await col("lessons").countDocuments({ userId: user._id })) >= MAX_LESSONS_PER_PLAYER) {
      throw new HttpError(409, "LIBRARY_FULL", "YOUR LIBRARY IS FULL. DELETE A LESSON FIRST.");
    }

    let plan;
    try {
      plan = await planLesson({ ...input, level: user.educationLevel });
    } catch (error) {
      if (!(error instanceof AiError)) throw error;
      console.error("Lesson plan failed:", error.code, error.message);
      throw new HttpError(
        503,
        "AI_UNAVAILABLE",
        error.code === "NO_KEY"
          ? "LESSONS CANNOT BE CREATED YET."
          : "THE SERVER IS BUSY. TRY AGAIN IN A MOMENT."
      );
    }

    if (plan.verdict === "not_learnable") {
      throw new HttpError(422, "NOT_LEARNABLE", NOT_LEARNABLE_MESSAGE, { reason: plan.reason });
    }
    if (plan.verdict === "not_available") {
      throw new HttpError(422, "NOT_AVAILABLE", NOT_AVAILABLE_MESSAGE, { reason: plan.reason });
    }

    const lesson = {
      _id: randomUUID(),
      userId: user._id,
      name: input.name,
      source: input.source,
      description: input.description,
      fileName: input.fileName,
      level: user.educationLevel,
      summary: plan.summary,
      status: "building",
      statusMessage: "WRITING CHAPTER 1",
      statusUpdatedAt: new Date(),
      chapters: plan.chapters.map((chapter, index) => ({
        id: randomUUID(),
        title: (chapter.title || `CHAPTER ${index + 1}`).toUpperCase().slice(0, 48),
        points: chapter.points ?? [],
<<<<<<< HEAD
        intro: "",
        objectives: [],
        content: "",
        extras: [],
        check: [],
        summary: "",
        keyPoints: [],
        terms: [],
=======
        content: "",
        keyPoints: [],
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
        status: "queued",
        error: null,
        attempts: 0,
        publishedAt: null,
        quiz: { status: "pending", count: 0, attempts: 0, updatedAt: new Date(0) },
      })),
      doneChapters: [],
      progress: 0,
      stats: emptyStats(),
      quiz: { status: "pending", count: 0, attempts: 0, updatedAt: new Date(0) },
      createdAt: new Date(),
      finishedAt: null,
      purged: false,
    };

    await col("lessons").insertOne(lesson);
    await col("lessonSources").insertOne({
      _id: lesson._id,
      userId: user._id,
      text: input.text,
      file: input.file,
      createdAt: new Date(),
    });

    // chapter 1 (then its quiz, then chapter 2, ...) is written in the background
    startPipeline(lesson._id);

    return { status: 201, body: { lesson: summarize(lesson) } };
  });

  // Deleting a lesson is the only thing that removes its stored questions.
  route("DELETE", "/api/lessons/:id", { auth: true }, async ({ user, params }) => {
    const lesson = await col("lessons").findOne({ _id: params.id, userId: user._id });
    if (!lesson) throw new HttpError(404, "NOT_FOUND", "LESSON NOT FOUND.");

    await col("lessons").deleteOne({ _id: lesson._id });
    await col("questions").deleteMany({ lessonId: lesson._id });
    await col("lessonSources").deleteOne({ _id: lesson._id });
    return { body: { ok: true } };
  });

  // FINISHED at the bottom of a chapter. Only a finished chapter unlocks the
  // next one.
  route("POST", "/api/lessons/:id/chapters/:chapterId/complete", { auth: true, maxBytes: 1000 }, async ({ user, params }) => {
    const lesson = await col("lessons").findOne({ _id: params.id, userId: user._id });
    const views = lesson ? chapterViews(lesson) : [];
    const index = views.findIndex((view) => view.id === params.chapterId);

    if (!lesson || index === -1) throw new HttpError(404, "NOT_FOUND", "CHAPTER NOT FOUND.");
    if (!views[index].available) throw new HttpError(409, "NOT_READY", "THIS CHAPTER IS STILL BEING WRITTEN.");
    if (!views[index].unlocked) {
      throw new HttpError(403, "LOCKED", `FINISH CHAPTER ${index} BEFORE THIS ONE.`);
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
    await pushLesson(user._id);
    return { body: { lesson: summarize(updated), finished } };
  });
}
