import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useLesson, useTopics } from "../lib/topics";
import { usePageTransition } from "../context/transitionContext";
import { getEducationLevel } from "../../shared/gameRules.js";
import ReturnLink from "../components/ReturnLink";
import "../styles/SubPage.css";
import "../styles/Library.css";
import "../styles/Study.css";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The AI "writes" a chapter on the white panel. The text appears like
// handwriting; tapping the panel shows everything at once.
function useWriter(total, animate) {
  const [shown, setShown] = useState(animate ? 0 : total);
  const skipped = useRef(false);

  useEffect(() => {
    if (!animate) return undefined;

    // about 9 seconds for a long chapter, never slower than 160 characters a second
    const perSecond = Math.max(160, total / 9);
    const start = performance.now();
    let frame;

    function tick(now) {
      if (skipped.current) return;
      const count = Math.min(total, Math.floor(((now - start) / 1000) * perSecond));
      setShown(count);
      if (count < total) frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animate, total]);

  return {
    shown,
    done: shown >= total,
    skip: () => {
      skipped.current = true;
      setShown(total);
    },
  };
}

// Everything that is written on the panel, in order.
function buildBlocks(chapter) {
  const blocks = chapter.content
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((text) => ({ kind: "p", text }));

  const points = chapter.keyPoints ?? [];
  if (points.length > 0) {
    blocks.push({ kind: "h", text: "KEY POINTS" });
    points.forEach((text) => blocks.push({ kind: "li", text }));
  }
  return blocks;
}

function ChapterSheet({ topic, chapter, index, count, animate, onFinished, busy }) {
  const blocks = useMemo(() => buildBlocks(chapter), [chapter]);
  const total = useMemo(() => blocks.reduce((sum, block) => sum + block.text.length, 0), [blocks]);
  const { shown, done, skip } = useWriter(total, animate);

  // which part of each block is written so far
  const starts = blocks.map((_, i) => blocks.slice(0, i).reduce((sum, block) => sum + block.text.length, 0));
  const visible = blocks.map((block, i) => {
    const chars = Math.max(0, Math.min(block.text.length, shown - starts[i]));
    return { ...block, text: block.text.slice(0, chars), writing: chars > 0 && chars < block.text.length };
  });

  const level = getEducationLevel(topic.level).label;

  return (
    <div className="chapter-white" onClick={done ? undefined : skip}>
      <article className="chapter-sheet">
        <p className="chapter-count">
          CHAPTER {index + 1} / {count} · {level}
        </p>
        <h2 className="chapter-title">{chapter.title}</h2>

        {/* the full text for screen readers; the animated copy is decoration */}
        <div className="sr-only">
          {chapter.content}
          {(chapter.keyPoints ?? []).join(" ")}
        </div>

        <div className="chapter-text" aria-hidden="true">
          {visible.map((block, i) => {
            if (!block.text) return null;
            const caret = block.writing ? <i className="chapter-caret" /> : null;
            if (block.kind === "h") return <h3 key={i}>{block.text}{caret}</h3>;
            if (block.kind === "li") return null; // grouped below
            return <p key={i}>{block.text}{caret}</p>;
          })}

          {(chapter.keyPoints ?? []).length > 0 && (
            <ul className="chapter-points">
              {visible.map((block, i) =>
                block.kind === "li" && block.text ? (
                  <li key={i}>{block.text}{block.writing ? <i className="chapter-caret" /> : null}</li>
                ) : null
              )}
            </ul>
          )}
        </div>

        {!done && <p className="chapter-skip">TAP ANYWHERE TO SKIP THE WRITING</p>}

        {done && (
          <button type="button" className="chapter-next" disabled={busy} onClick={onFinished}>
            {index + 1 < count ? "NEXT CHAPTER >" : "FINISHED"}
          </button>
        )}
      </article>
    </div>
  );
}

// A chapter that is still being written, or one the student has to unlock by
// finishing the chapter before it. Both update themselves (the live lesson
// list arrives over SSE).
function ChapterWaiting({ topic, chapter, index }) {
  const { transitionTo } = usePageTransition();
  const previous = index > 0 ? topic.chapters[index - 1] : null;
  const locked = chapter.available && !chapter.unlocked;

  return (
    <div className="chapter-white">
      <article className="chapter-sheet">
        <p className="chapter-count">
          CHAPTER {index + 1} / {topic.chapters.length}
        </p>
        <h2 className="chapter-title">{chapter.title}</h2>

        {locked ? (
          <>
            <p className="chapter-wait">
              FINISH CHAPTER {index} FIRST. CHAPTERS OPEN ONE AT A TIME.
            </p>
            <button
              type="button"
              className="chapter-next"
              onClick={() => transitionTo(`/study/${topic.id}/${previous.id}`)}
            >
              GO TO CHAPTER {index}
            </button>
          </>
        ) : (
          <>
            <p className="chapter-wait">
              {chapter.status === "failed"
                ? chapter.error || "THIS CHAPTER COULD NOT BE FINISHED."
                : "THIS CHAPTER IS BEING WRITTEN. IT OPENS ON ITS OWN WHEN IT IS READY."}
            </p>
            <p className="chapter-skip">THIS PAGE UPDATES BY ITSELF</p>
          </>
        )}
      </article>
    </div>
  );
}

// One chapter of a lesson, on a full white panel. FINISHED at the bottom marks
// the chapter as done and opens the next one; finishing the last chapter
// finishes the lesson.
export default function Chapter() {
  const { topicId, chapterId } = useParams();
  const { transitionTo } = usePageTransition();
  const { completeChapter, getTopic, ready } = useTopics();
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const topic = getTopic(topicId);
  const index = topic ? (topic.chapters ?? []).findIndex((chapter) => chapter.id === chapterId) : -1;
  const view = index >= 0 ? topic.chapters[index] : null;
  const readable = Boolean(view?.unlocked);

  const { lesson, error, loading } = useLesson(topicId, {
    enabled: readable,
    revision: readable ? 1 : 0,
  });

  if (notice) {
    return (
      <section className="sub-page study">
        <div className="topic-modal-backdrop">
          <div className="topic-modal chapter-finished" role="dialog" aria-modal="true" aria-label={notice.title}>
            <h2 className="delete-modal-title">{notice.title}</h2>
            <p className="chapter-finished-text">{notice.text}</p>
            <button type="button" onClick={() => transitionTo(`/study/${topicId}`)}>
              OK
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!ready) return null;
  if (!topic || index === -1) return <Navigate to={`/study/${topicId}`} replace />;

  async function handleFinished() {
    if (busy) return;
    setBusy(true);
    setProblem("");

    try {
      const { finished, lesson: updated } = await completeChapter(topic.id, chapterId);

      if (finished) {
        setNotice({ title: "LESSON FINISHED", text: `${updated.name.toUpperCase()} IS COMPLETE.` });
        return;
      }

      const next = updated.chapters[index + 1];
      if (next?.unlocked) {
        transitionTo(`/study/${updated.id}/${next.id}`);
        return;
      }

      // the next chapter unlocks now but may still be written by the AI
      setNotice({
        title: `CHAPTER ${index + 1} FINISHED`,
        text: "THE NEXT CHAPTER IS STILL BEING WRITTEN. IT OPENS ON THE STUDY PAGE AS SOON AS IT IS READY.",
      });
    } catch (err) {
      setProblem(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sub-page study chapter-page">
      <ReturnLink to={`/study/${topic.id}`} />
      <h1 className="sr-only">{view.title}</h1>

      {readable && error && <p className="study-status">{error}</p>}

      {readable && !error && (loading || !lesson) && <div className="chapter-white" />}

      {readable && !error && lesson && (
        <ChapterSheet
          key={chapterId}
          topic={lesson}
          chapter={lesson.chapters[index]}
          index={index}
          count={lesson.chapters.length}
          animate={!view.done && !prefersReducedMotion()}
          busy={busy}
          onFinished={handleFinished}
        />
      )}

      {!readable && <ChapterWaiting topic={topic} chapter={view} index={index} />}

      {problem && <p className="chapter-problem">{problem}</p>}
    </section>
  );
}
