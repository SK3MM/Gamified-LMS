import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "./api";

// ---------------------------------------------------------------------------
// TOPICS (library cards)
// ---------------------------------------------------------------------------
// Lessons live in MongoDB behind the server. A new lesson is planned first
// (chapters + the points each must teach), then the server writes ONE chapter
// at a time, publishes it, and writes that chapter's quiz in the background.
// The list is updated live over Server-Sent Events, so chapters appear without
// a refresh; if that connection fails the store polls instead.
//
// The pages only call useTopics() (the list) or useLesson() (one lesson with
// the full chapter text). The list is kept in a small shared store, so moving
// between pages does not blank the screen while it reloads.
//
// Topic shape (from the server):
//   id, name, source ("created" | "upload"), fileName, level, summary,
//   status ("building" | "ready" | "failed"), statusMessage,
//   chapters: [{ id, title, status, available, unlocked, done, quizStatus, error }],
//   doneChapters: [chapter id], progress (0-100, = chapters done),
//   stats: { <stat key>: { played, wins } },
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

// Library uploads accept PDF, TXT, DOCX and PPTX.
export const ACCEPTED_FILES =
  ".pdf,.txt,.docx,.pptx,application/pdf,text/plain," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const ACCEPTED_EXTENSIONS = ["pdf", "txt", "docx", "pptx"];
const MAX_TEXT_CHARS = 300000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

// Returns an error message for a rejected file, or "" when it is fine.
export function validateTopicFile(file) {
  if (!file) return "CHOOSE A FILE FIRST.";

  const extension = file.name.split(".").pop().toLowerCase();
  if (!ACCEPTED_EXTENSIONS.includes(extension)) {
    return "ONLY PDF, TXT, DOCX OR PPTX FILES ARE ACCEPTED.";
  }

  if (file.size > MAX_FILE_BYTES) return "THE FILE IS TOO LARGE (10 MB MAX).";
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

// ---------- live updates ----------
// Chapter 1 is published long before chapter 2 exists, so the list has to
// change on its own. The server streams the fresh list over SSE; if that
// connection cannot stay open, the store polls every few seconds instead.
let events = null;
let pollTimer = null;

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(() => {
    refreshTopics().catch(() => {});
  }, 5000);
}

function stopPolling() {
  if (!pollTimer) return;
  clearInterval(pollTimer);
  pollTimer = null;
}

function connectEvents() {
  if (events || typeof EventSource === "undefined") return;

  events = new EventSource("/api/lessons/events");
  events.onopen = stopPolling;
  events.onerror = startPolling; // EventSource reconnects by itself
  events.onmessage = (event) => {
    let data;
    try {
      data = JSON.parse(event.data);
    } catch {
      return;
    }
    if (Array.isArray(data?.lessons)) setState({ ready: true, lessons: data.lessons, loadError: "" });
  };
}

function disconnectEvents() {
  events?.close();
  events = null;
  stopPolling();
}

// Signing in or out starts from nothing.
export const resetTopics = () => {
  disconnectEvents();
  setState({ ready: false, userId: null, lessons: [], loadError: "" });
};

let loading = null;

// Reloads the player's lessons from the server (calls in flight are shared).
export function refreshTopics() {
  loading ??= api("/lessons")
    .then(({ userId, lessons }) => {
      setState({ ready: true, userId, lessons, loadError: "" });
      connectEvents();
    })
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
        // PDF stays a PDF (the AI reads it); DOCX/PPTX are unpacked on the server
        body.fileBase64 = await fileToBase64(file);
      }
    }

    const { lesson } = await api("/lessons", { method: "POST", body });
    if (!state.lessons.some((item) => item.id === lesson.id)) {
      setState({ lessons: [...state.lessons, lesson] });
    }
    return lesson;
  }, []);

  // FINISHED at the bottom of a chapter.
  // -> { finished, lesson } (finished = it was the last chapter)
  const completeChapter = useCallback(async (id, chapterId) => {
    const { lesson, finished } = await api(`/lessons/${id}/chapters/${chapterId}/complete`, {
      method: "POST",
    });
    replaceLesson(lesson);
    return { finished, lesson };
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

  // The Library shows everything, in this order:
  //   NEW       lessons that have not been started (newest first)
  //   CURRENT   lessons being studied
  //   FINISHED  finished (100%) lessons, in the order they were finished
  const library = useMemo(() => {
    const started = (topic) => (topic.progress ?? 0) > 0;
    const added = (topic) => new Date(topic.createdAt).getTime() || 0;

    return [
      ...topics.filter((topic) => !started(topic)).sort((a, b) => added(b) - added(a)),
      ...topics.filter(started),
      ...[...finished].sort(
        (a, b) => new Date(a.finishedAt).getTime() - new Date(b.finishedAt).getTime()
      ),
    ];
  }, [topics, finished]);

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

// One lesson with the full text of its unlocked chapters (for the chapter
// page). `revision` refetches when the live list says a chapter just became
// available; `enabled` keeps the request back until there is something to read.
// -> { lesson, loading, error }
export function useLesson(id, { revision = 0, enabled = true } = {}) {
  const navigate = useNavigate();
  const [result, setResult] = useState({ id: null, revision: -1, lesson: null, error: "" });

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;

    api(`/lessons/${id}`)
      .then(({ lesson }) => {
        if (!cancelled) setResult({ id, revision, lesson, error: "" });
      })
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) navigate("/login", { replace: true });
        else setResult({ id, revision, lesson: null, error: error.message });
      });

    return () => {
      cancelled = true;
    };
  }, [id, revision, enabled, navigate]);

  const current = enabled && result.id === id && result.revision === revision;
  return {
    lesson: current ? result.lesson : null,
    error: current ? result.error : "",
    loading: enabled && !current,
  };
}
