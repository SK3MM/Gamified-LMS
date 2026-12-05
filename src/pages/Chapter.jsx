import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useLesson, useTopics } from "../lib/topics";
import { usePageTransition } from "../context/transitionContext";
import { getEducationLevel } from "../../shared/gameRules.js";
import ReturnLink from "../components/ReturnLink";
import { KnowledgeCheck, VisualBlock } from "../components/ChapterBlocks";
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

const pad = (number) => String(number).padStart(2, "0");

// The text of a chapter in the order it is written and read. Older chapters
// (made before the lesson flow) only have `content` and `keyPoints`: they get
// the sections they do have.
function splitChapter(chapter) {
  const paragraphs = (chapter.content ?? "")
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);

  const intro = chapter.intro ?? "";
  const objectives = chapter.objectives ?? [];
  const extras = chapter.extras ?? [];
  const check = chapter.check ?? [];
  const summary = chapter.summary ?? "";
  const keyPoints = chapter.keyPoints ?? [];
  const terms = chapter.terms ?? [];

  const termLines = terms.map((item) => `${item.term} — ${item.meaning}`);

  // every character that is "written" by the pen, in reading order
  const total = [intro, ...objectives, ...paragraphs, summary, ...keyPoints, ...termLines].reduce(
    (sum, part) => sum + part.length,
    0
  );

  // sections that exist for this chapter, numbered 01, 02 ...
  const names = [
    intro && "INTRODUCTION",
    objectives.length > 0 && "LEARNING OBJECTIVES",
    "MAIN CONTENT",
    check.length > 0 && "KNOWLEDGE CHECK",
    (summary || keyPoints.length > 0) && (summary ? "CHAPTER SUMMARY" : "KEY POINTS"),
  ].filter(Boolean);
  const numberOf = (name) => pad(names.indexOf(name) + 1);

  const words = [intro, ...objectives, ...paragraphs, summary].join(" ").split(/\s+/).filter(Boolean).length;

  return {
    intro, objectives, paragraphs, extras, check, summary, keyPoints, terms, termLines,
    total, numberOf, minutes: Math.max(1, Math.ceil(words / 200)),
  };
}

// Hands out the written part of each text: the pen has "written" `shown`
// characters so far, in reading order.
function makeWriter(shown, done) {
  let budget = shown;
  return {
    write(text) {
      const count = Math.max(0, Math.min(text.length, budget));
      budget -= count;
      return { text: text.slice(0, count), writing: count > 0 && count < text.length };
    },
    // true once the pen has finished everything before this point
    reached: () => done || budget > 0,
  };
}

function Caret({ on }) {
  return on ? <i className="chapter-caret" /> : null;
}

function Section({ number, title, show, children }) {
  if (!show) return null;
  return (
    <section className="study-section">
      <h3 className="study-heading">
        <span>{number}</span> — {title}
      </h3>
      {children}
    </section>
  );
}

function ChapterSheet({ topic, chapter, index, count, animate, onFinished, busy }) {
  const doc = useMemo(() => splitChapter(chapter), [chapter]);
  const { shown, done, skip } = useWriter(doc.total, animate);
  const writer = makeWriter(shown, done);

  const level = getEducationLevel(topic.level).label;
<<<<<<< HEAD

  // pieces, in the order they are written
  const intro = writer.write(doc.intro);
  const goals = doc.objectives.map((goal) => ({ goal, ...writer.write(goal) }));
  const mainStarted = writer.reached();

  const body = [];
  const extrasAt = (after) => doc.extras.filter((block) => block.after === after);
  const placeExtras = (after) =>
    extrasAt(after).forEach((block, i) => {
      if (writer.reached()) body.push(<VisualBlock key={`x${after}-${i}`} block={block} />);
    });

  placeExtras(0);
  doc.paragraphs.forEach((paragraph, i) => {
    const part = writer.write(paragraph);
    if (part.text) {
      body.push(
        <p key={`p${i}`} className="study-p">
          {part.text}
          <Caret on={part.writing} />
        </p>
      );
    }
    placeExtras(i + 1);
  });

  const checkReached = writer.reached();
  const summary = writer.write(doc.summary);
  const points = doc.keyPoints.map((point) => ({ point, ...writer.write(point) }));
  const terms = doc.termLines.map((line, i) => ({ ...doc.terms[i], ...writer.write(line) }));
=======
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc

  return (
    <div className="chapter-white" onClick={done ? undefined : skip}>
      <article className="chapter-sheet">
        <p className="chapter-count">
<<<<<<< HEAD
          CHAPTER {index + 1} / {count} · {level} · {doc.minutes} MIN READ
=======
          CHAPTER {index + 1} / {count} · {level}
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
        </p>
        <h2 className="chapter-title">{chapter.title}</h2>
        <p className="chapter-lesson">{topic.name}</p>

        {/* the full text for screen readers; the animated copy is decoration */}
        <div className="sr-only">
          {[chapter.intro, ...(chapter.objectives ?? []), chapter.content, chapter.summary, ...(chapter.keyPoints ?? [])]
            .filter(Boolean)
            .join(" ")}
        </div>

        <div className="chapter-text" aria-hidden={done ? undefined : "true"}>
          <Section number={doc.numberOf("INTRODUCTION")} title="INTRODUCTION" show={Boolean(doc.intro) && Boolean(intro.text)}>
            <p className="study-p">
              {intro.text}
              <Caret on={intro.writing} />
            </p>
          </Section>

<<<<<<< HEAD
          <Section
            number={doc.numberOf("LEARNING OBJECTIVES")}
            title="LEARNING OBJECTIVES"
            show={doc.objectives.length > 0 && goals.some((item) => item.text)}
          >
            <p className="study-lead">What the learner should understand after this chapter.</p>
            <ul className="study-goals">
              {goals.map((item, i) =>
                item.text ? (
                  <li key={i}>
                    {item.text}
                    <Caret on={item.writing} />
                  </li>
=======
          {(chapter.keyPoints ?? []).length > 0 && (
            <ul className="chapter-points">
              {visible.map((block, i) =>
                block.kind === "li" && block.text ? (
                  <li key={i}>{block.text}{block.writing ? <i className="chapter-caret" /> : null}</li>
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
                ) : null
              )}
            </ul>
          </Section>

          <Section number={doc.numberOf("MAIN CONTENT")} title="MAIN CONTENT" show={mainStarted && body.length > 0}>
            <div className="study-body">{body}</div>
          </Section>

          <Section number={doc.numberOf("KNOWLEDGE CHECK")} title="KNOWLEDGE CHECK" show={doc.check.length > 0 && checkReached}>
            <p className="study-lead">Test yourself on this chapter's ideas. These questions do not change your progress.</p>
            <KnowledgeCheck questions={doc.check} />
          </Section>

          <Section
            number={doc.numberOf(doc.summary ? "CHAPTER SUMMARY" : "KEY POINTS")}
            title={doc.summary ? "CHAPTER SUMMARY" : "KEY POINTS"}
            show={checkReached && (summary.text || points.some((item) => item.text))}
          >
            {doc.summary && (
              <p className="study-p">
                {summary.text}
                <Caret on={summary.writing} />
              </p>
            )}

            {points.some((item) => item.text) && (
              <>
                {doc.summary && <h4 className="study-subheading">KEY TAKEAWAYS</h4>}
                <ul className="chapter-points">
                  {points.map((item, i) =>
                    item.text ? (
                      <li key={i}>
                        {item.text}
                        <Caret on={item.writing} />
                      </li>
                    ) : null
                  )}
                </ul>
              </>
            )}

            {terms.some((item) => item.text) && (
              <>
                <h4 className="study-subheading">TERMINOLOGY</h4>
                <dl className="study-terms">
                  {terms.map((item, i) =>
                    item.text ? (
                      <div key={i}>
                        <dt>{item.term}</dt>
                        <dd>
                          {item.text.slice(Math.min(item.text.length, item.term.length + 3))}
                          <Caret on={item.writing} />
                        </dd>
                      </div>
                    ) : null
                  )}
                </dl>
              </>
            )}
          </Section>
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
