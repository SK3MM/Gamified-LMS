import { Navigate, useParams } from "react-router-dom";
import { useTopics } from "../lib/topics";
import { usePageTransition } from "../context/transitionContext";
import Carousel from "../components/Carousel";
import ReturnLink from "../components/ReturnLink";
import "../styles/SubPage.css";
import "../styles/Library.css";
import "../styles/Study.css";

const WRITING_LABEL = { writing: "WRITING…", queued: "WAITING", failed: "FAILED" };

<<<<<<< HEAD
const stateLabel = (chapter) =>
  chapter.done
    ? "DONE"
    : chapter.unlocked
      ? "NOT READ"
      : chapter.available
        ? "LOCKED"
        : (WRITING_LABEL[chapter.status] ?? "WAITING");

=======
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
// Study screen for one lesson: the chapter cards the AI planned, as cards (same
// look and swipe as the Library). Chapters are published one at a time, so a
// card can be WRITING, LOCKED (finish the chapter before it) or ready to read.
// Pressing a chapter opens it; FINISHED at the bottom of a chapter is what
// moves the lesson's progress and unlocks the next chapter.
export default function Study() {
  const { topicId } = useParams();
  const { transitionTo } = usePageTransition();
  const { ready, getTopic } = useTopics();

  if (!ready) return null;

  const topic = getTopic(topicId);
  if (!topic) return <Navigate to="/library" replace />;

  const chapters = topic.chapters ?? [];
  const building = (topic.status ?? "ready") !== "ready";

  return (
    <section className="sub-page study">
      <ReturnLink to="/library" />
      <h1 className="sr-only">Study — {topic.name}</h1>

      {chapters.length === 0 && <p className="study-status">THIS LESSON HAS NO CHAPTERS.</p>}

      {chapters.length > 0 && (
        <div className="study-landscape">
        <Carousel className="library-slider" label="Chapters">
          {chapters.map((chapter, index) => {
<<<<<<< HEAD
            const label = stateLabel(chapter);
=======
            const label = chapter.done
              ? "DONE"
              : chapter.unlocked
                ? "NOT READ"
                : chapter.available
                  ? "LOCKED"
                  : (WRITING_LABEL[chapter.status] ?? "WAITING");
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc

            return (
              <div className="library-item" key={chapter.id}>
                <button
                  type="button"
                  className={`library-card chapter-card ${chapter.done ? "is-done" : ""} ${chapter.unlocked ? "" : "is-pending"}`}
                  disabled={!chapter.unlocked}
                  onClick={() => transitionTo(`/study/${topic.id}/${chapter.id}`)}
                >
                  <span className="chapter-card-number">CHAPTER {index + 1}</span>
                  <span className="library-card-progress">{label}</span>
                </button>
                <span className="library-card-name">{chapter.title}</span>
              </div>
            );
          })}
        </Carousel>
        </div>
      )}

      {/* portrait: the same chapters as a plain list (the carousel is for landscape) */}
      {chapters.length > 0 && (
        <div className="study-portrait">
          <p className="study-portrait-kicker">STUDY</p>
          <h2 className="study-portrait-title">{topic.name}</h2>

          <ol className="study-list">
            {chapters.map((chapter, index) => (
              <li key={chapter.id}>
                <button
                  type="button"
                  className="study-row"
                  disabled={!chapter.unlocked}
                  onClick={() => transitionTo(`/study/${topic.id}/${chapter.id}`)}
                >
                  <b>{String(index + 1).padStart(2, "0")}</b>
                  <span className="study-row-title">{chapter.title}</span>
                  <span className="study-row-state">{stateLabel(chapter)}</span>
                </button>
              </li>
            ))}
          </ol>

          {building && <p className="study-note">{topic.statusMessage || "THIS LESSON IS BEING WRITTEN..."}</p>}
        </div>
      )}

      {building && (
        <p className="study-note">{topic.statusMessage || "THIS LESSON IS BEING WRITTEN..."}</p>
      )}

      {building && (
        <p className="study-note">{topic.statusMessage || "THIS LESSON IS BEING WRITTEN..."}</p>
      )}
    </section>
  );
}
