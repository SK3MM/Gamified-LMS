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
  const bullets = visible.filter((block) => block.kind === "li" && block.text);

  return (
    <div className="chapter-white" onClick={done ? undefined : skip}>
      <article className="chapter-sheet">
        <p className="chapter-count">
          CHAPTER {index + 1} / {count} · AI NOTES · {level}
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

          {bullets.length > 0 && (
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
            FINISHED
          </button>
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
  const { completeChapter } = useTopics();
  const { lesson, error, loading } = useLesson(topicId);
  const [finishedName, setFinishedName] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  if (finishedName) {
    return (
      <section className="sub-page study">
        <div className="topic-modal-backdrop">
          <div className="topic-modal chapter-finished" role="dialog" aria-modal="true" aria-label="Lesson finished">
            <h2 className="delete-modal-title">LESSON FINISHED</h2>
            <p className="chapter-finished-text">{finishedName} IS COMPLETE.</p>
            <button type="button" onClick={() => transitionTo("/library")}>
              OK
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="sub-page study">
        <ReturnLink to={`/study/${topicId}`} />
        <p className="study-status">{error}</p>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="sub-page study chapter-page">
        <ReturnLink to={`/study/${topicId}`} />
        <div className="chapter-white" />
      </section>
    );
  }

  const chapters = lesson?.chapters ?? [];
  const index = chapters.findIndex((chapter) => chapter.id === chapterId);
  if (!lesson || index === -1) return <Navigate to={`/study/${topicId}`} replace />;

  const chapter = chapters[index];
  const isLast = index === chapters.length - 1;
  const alreadyDone = lesson.doneChapters.includes(chapter.id);
  // chapters already finished show at once; new ones are written live
  const animate = !alreadyDone && !prefersReducedMotion();

  async function handleFinished() {
    if (busy) return;
    setBusy(true);
    setProblem("");

    try {
      const { finished } = await completeChapter(lesson.id, chapter.id);

      if (finished) {
        setFinishedName(lesson.name.toUpperCase());
        return;
      }

      transitionTo(isLast ? `/study/${lesson.id}` : `/study/${lesson.id}/${chapters[index + 1].id}`);
    } catch (err) {
      setProblem(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="sub-page study chapter-page">
      <ReturnLink to={`/study/${lesson.id}`} />
      <h1 className="sr-only">{chapter.title}</h1>

      <ChapterSheet
        key={chapter.id}
        topic={lesson}
        chapter={chapter}
        index={index}
        count={chapters.length}
        animate={animate}
        busy={busy}
        onFinished={handleFinished}
      />

      {problem && <p className="chapter-problem">{problem}</p>}
    </section>
  );
}
