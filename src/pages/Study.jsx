import { Navigate, useParams } from "react-router-dom";
import { useTopics } from "../lib/topics";
import { usePageTransition } from "../context/transitionContext";
import Carousel from "../components/Carousel";
import ReturnLink from "../components/ReturnLink";
import "../styles/SubPage.css";
import "../styles/Library.css";
import "../styles/Study.css";

// Study screen for one lesson: the chapter titles the AI made, as cards (same
// look and swipe as the Library). Pressing a chapter opens it; FINISHED at
// the bottom of a chapter is what moves the lesson's progress.
export default function Study() {
  const { topicId } = useParams();
  const { transitionTo } = usePageTransition();
  const { ready, getTopic } = useTopics();

  if (!ready) return null;

  const topic = getTopic(topicId);
  if (!topic) return <Navigate to="/library" replace />;

  const chapters = topic.chapters ?? [];
  const done = topic.doneChapters ?? [];

  return (
    <section className="sub-page study">
      <ReturnLink to="/library" />
      <h1 className="sr-only">Study — {topic.name}</h1>

      {chapters.length === 0 && <p className="study-status">THIS LESSON HAS NO CHAPTERS.</p>}

      {chapters.length > 0 && (
        <Carousel className="library-slider" label="Chapters">
          {chapters.map((chapter, index) => {
            const isDone = done.includes(chapter.id);
            return (
              <div className="library-item" key={chapter.id}>
                <button
                  type="button"
                  className={`library-card chapter-card ${isDone ? "is-done" : ""}`}
                  onClick={() => transitionTo(`/study/${topic.id}/${chapter.id}`)}
                >
                  <span className="chapter-card-number">CHAPTER {index + 1}</span>
                  <span className="library-card-progress">{isDone ? "DONE" : "NOT READ"}</span>
                </button>
                <span className="library-card-name">{chapter.title}</span>
              </div>
            );
          })}
        </Carousel>
      )}
    </section>
  );
}
