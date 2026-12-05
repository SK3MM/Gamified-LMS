import { useState } from "react";
import { useTopics } from "../lib/topics";
import { usePageTransition } from "../context/transitionContext";
import Carousel from "../components/Carousel";
import ReturnLink from "../components/ReturnLink";
import TopicModal from "../components/TopicModal";
import DeleteLessonModal from "../components/DeleteLessonModal";
import "../styles/SubPage.css";
import "../styles/Library.css";

export default function Library() {
  const { transitionTo } = usePageTransition();
  const { library, ready, loadError, addTopic, removeTopic } = useTopics();
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <section className="sub-page library">
      <ReturnLink to="/home" />
      <h1 className="sr-only">Library</h1>

      {/* Upper right: delete a lesson */}
      <button
        type="button"
        className="library-trash"
        aria-label="Delete a lesson"
        onClick={() => setDeleteOpen(true)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5A.5.5 0 0 1 9.5 4h5a.5.5 0 0 1 .5.5V7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {loadError && !ready && <p className="mode-empty">{loadError}</p>}

      {ready && (
        <Carousel className="library-slider" label="Your topics">
          {/* Empty card: add a topic */}
          <div className="library-item" key="add">
            <button
              type="button"
              className="library-card is-add"
              aria-label="Add a topic"
              onClick={() => setModalOpen(true)}
            >
              +
            </button>
          </div>

          {/* One card per lesson: progress inside, subject underneath.
              Finished lessons (100%) sit at the very end, marked DONE,
              until the player deletes them. */}
          {library.map((topic) => {
            const done = Boolean(topic.finishedAt);
            const building = (topic.status ?? "ready") === "building";
            return (
              <div className="library-item" key={topic.id}>
                <button
                  type="button"
                  className={`library-card ${done ? "is-done" : ""}`}
                  onClick={() => transitionTo(`/study/${topic.id}`)}
                >
                  {done && <span className="library-card-done">DONE</span>}
                  <span className="library-card-progress">
                    {building ? "WRITING…" : topic.status === "failed" ? "INCOMPLETE" : `PROGRESS ${topic.progress}%`}
                  </span>
                </button>
                <span className="library-card-name">{topic.name.toUpperCase()}</span>
              </div>
            );
          })}
        </Carousel>
      )}

      {modalOpen && (
        <TopicModal onClose={() => setModalOpen(false)} onAdd={addTopic} />
      )}

      {deleteOpen && (
        <DeleteLessonModal
          topics={library}
          onDelete={removeTopic}
          onClose={() => setDeleteOpen(false)}
        />
      )}
    </section>
  );
}
