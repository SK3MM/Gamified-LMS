import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "./api";

// ---------------------------------------------------------------------------
// TOPICS (library cards)
// ---------------------------------------------------------------------------
// Lessons live in MongoDB behind the server. The AI scans a new lesson, makes
// it easy to understand for the player's education level, and splits it into
// chapters with key points; it also writes the quiz questions in the
// background and the server stores them with the lesson.
//
// The pages only call useTopics() (the list) or useLesson() (one lesson with
// the full chapter text). The list is kept in a small shared store, so moving
// between pages does not blank the screen while it reloads.
//
// Topic shape (from the server):
//   id, name, source ("created" | "upload"), fileName, level, summary,
//   chapters: [{ id, title }], doneChapters: [chapter id],
//   progress (0-100, = chapters done), stats: { <stat key>: { played, wins } },
//   playable (1+ chapter studied and not finished), quizStatus,
//   createdAt, finishedAt (set when every chapter is done)
//
// FINISHED lessons (100%) stay in the Library as "done", at the very end of
// the cards. The modes and Home only use the lessons still being studied, and
// only lessons with at least one studied chapter can be played.
// ---------------------------------------------------------------------------

// The 3 play modes (opened from MODES). Emperor replaces the old Weekly Boss.
export const SECTIONS = [
  { id: "adventure", label: "ADVENTURE" },
  { id: "daily-quest", label: "DAILY QUEST" },
  { id: "emperor", label: "EMPEROR" },
];

// Win / match stats are kept per play mode. Emperor has two sub-modes.
export const STAT_KEYS = ["adventure", "daily-quest", "critical", "nightmare"];

// Which stat keys make up each mode on the Progress page.
export const MODE_STATS = {
  adventure: ["adventure"],
  "daily-quest": ["daily-quest"],
  emperor: ["critical", "nightmare"],
};

// Library uploads accept PDF and TXT only.
export const ACCEPTED_FILES = ".pdf,.txt,application/pdf,text/plain";
const ACCEPTED_EXTENSIONS = ["pdf", "txt"];
const ACCEPTED_MIME = ["application/pdf", "text/plain", ""];
const MAX_TEXT_CHARS = 200000;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

// Returns an error message for a rejected file, or "" when it is fine.
export function validateTopicFile(file) {
  if (!file) return "CHOOSE A FILE FIRST.";

  const extension = file.name.split(".").pop().toLowerCase();
  const allowed =
    ACCEPTED_EXTENSIONS.includes(extension) &&
    ACCEPTED_MIME.includes(file.type);
  if (!allowed) return "ONLY PDF OR TXT FILES ARE ACCEPTED.";

  if (extension === "pdf" && file.size > MAX_PDF_BYTES) return "THE PDF IS TOO LARGE (10 MB MAX).";
  return "";
}

export function topicNameFromFile(fileName) {
  return fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
}

// Win rate as a whole percent, or null when nothing has been played yet.
export function winRate({ played, wins }) {
  return played > 0 ? Math.round((wins / played) * 100) : null;
}

// Matches played / won for one stat key, added up across every lesson.
export function statTotal(topics, key) {
  return topics.reduce(
    (sum, topic) => ({
      played: sum.played + (topic.stats?.[key]?.played ?? 0),
      wins: sum.wins + (topic.stats?.[key]?.wins ?? 0),
    }),
    { played: 0, wins: 0 }
  );
}

// ---------- the shared store ----------
let state = { ready: false, userId: null, lessons: [], loadError: "" };
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

// Signing in or out starts from nothing.
export const resetTopics = () => setState({ ready: false, userId: null, lessons: [], loadError: "" });

let loading = null;

// Reloads the player's lessons from the server (calls in flight are shared).
export function refreshTopics() {
  loading ??= api("/lessons")
    .then(({ userId, lessons }) => setState({ ready: true, userId, lessons, loadError: "" }))
    .catch((error) => {
      if (!state.ready) setState({ loadError: error.message });
      throw error;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

const replaceLesson = (lesson) =>
  setState({ lessons: state.lessons.map((item) => (item.id === lesson.id ? lesson : item)) });

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("COULD NOT READ THE FILE."));
    reader.readAsDataURL(file);
  });
}

export function useTopics() {
  const navigate = useNavigate();
  const snapshot = useSyncExternalStore(subscribe, () => state);

  // load (or quietly refresh) when a page opens; a signed-out visitor goes to Login
  useEffect(() => {
    refreshTopics().catch((error) => {
      if (error instanceof ApiError && error.status === 401) navigate("/login", { replace: true });
      else console.error("Topics load error:", error);
    });
  }, [navigate]);

  // data: { name, source, file?, description? } -> the saved topic.
  // The server's AI scans the lesson first (this can take a while). It throws
  // an ApiError with a readable message — "THIS LESSON IS NOT LEARNABLE" /
  // "THIS LESSON IS NOT AVAILABLE" (and data.reason) when it cannot be studied.
  const addTopic = useCallback(async ({ name, source, file, description }) => {
    const body = { name: name.trim(), description: description?.trim() || "", source };

    if (file) {
      body.fileName = file.name;
      if (file.name.toLowerCase().endsWith(".txt")) {
        body.text = (await file.text()).slice(0, MAX_TEXT_CHARS);
      } else {
        body.pdfBase64 = await fileToBase64(file);
      }
    }

    const { lesson } = await api("/lessons", { method: "POST", body });
    setState({ lessons: [...state.lessons, lesson] });
    return lesson;
  }, []);

  // FINISHED at the bottom of a chapter. -> { finished } (true when it was the last one)
  const completeChapter = useCallback(async (id, chapterId) => {
    const { lesson, finished } = await api(`/lessons/${id}/chapters/${chapterId}/complete`, {
      method: "POST",
    });
    replaceLesson(lesson);
    return { finished };
  }, []);

  // Deleting a lesson also deletes its stored quiz questions (on the server).
  const removeTopic = useCallback(async (id) => {
    try {
      await api(`/lessons/${id}`, { method: "DELETE" });
      setState({ lessons: state.lessons.filter((item) => item.id !== id) });
    } catch (error) {
      console.error("Could not delete the lesson:", error);
    }
  }, []);

  const all = snapshot.lessons;

  // Modes and Home only see lessons that are still being studied.
  const topics = useMemo(() => all.filter((topic) => !topic.finishedAt), [all]);
  const finished = useMemo(() => all.filter((topic) => topic.finishedAt), [all]);

  // ...and a lesson can only be PLAYED once 1+ of its chapters has been studied.
  const playable = useMemo(() => topics.filter((topic) => topic.playable), [topics]);

  // The Library shows everything: lessons being studied first, finished
  // (100%) lessons last, in the order they were finished.
  const library = useMemo(
    () => [
      ...topics,
      ...[...finished].sort(
        (a, b) => new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime()
      ),
    ],
    [topics, finished]
  );

  // Study can open any lesson in the Library, finished ones included.
  const getTopic = useCallback(
    (id) => all.find((topic) => topic.id === id) ?? null,
    [all]
  );

  return useMemo(
    () => ({
      topics,
      playable,
      finished,
      library,
      ready: snapshot.ready,
      loadError: snapshot.loadError,
      userId: snapshot.userId,
      addTopic,
      getTopic,
      removeTopic,
      completeChapter,
    }),
    [topics, playable, finished, library, snapshot, addTopic, getTopic, removeTopic, completeChapter]
  );
}

// One lesson with the full text of its chapters (for the Study chapter page).
// -> { lesson, loading, error }
export function useLesson(id) {
  const navigate = useNavigate();
  const [result, setResult] = useState({ id: null, lesson: null, error: "" });

  useEffect(() => {
    let cancelled = false;

    api(`/lessons/${id}`)
      .then(({ lesson }) => {
        if (!cancelled) setResult({ id, lesson, error: "" });
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) navigate("/login", { replace: true });
        else setResult({ id, lesson: null, error: error.message });
      });

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const current = result.id === id;
  return {
    lesson: current ? result.lesson : null,
    error: current ? result.error : "",
    loading: !current,
  };
}
