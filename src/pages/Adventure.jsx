import { useState } from "react";
import { useTopics } from "../lib/topics";
import { usePageTransition } from "../context/transitionContext";
import Carousel from "../components/Carousel";
import ReturnLink from "../components/ReturnLink";
import StartButton from "../components/StartButton";
import PotionPanel from "../components/PotionPanel";
import "../styles/SubPage.css";
import "../styles/Adventure.css";

// ADVENTURE: pick any one lesson from the library and start. Repeatable.
export default function Adventure() {
  const { transitionTo } = usePageTransition();
  const { topics, playable, ready, loadError } = useTopics();
  const [selectedId, setSelectedId] = useState(null);

  const selected = playable.find((topic) => topic.id === selectedId) ?? null;

  return (
    <section className="sub-page adventure">
      <ReturnLink to="/play" />
      <h1 className="sr-only">Adventure</h1>

      {loadError && <p className="mode-empty">{loadError}</p>}

      {ready && topics.length === 0 && (
        <p className="mode-empty">NO LESSONS YET — ADD ONE IN THE LIBRARY.</p>
      )}

      {ready && topics.length > 0 && (
        <Carousel className="adventure-slider" label="Pick a lesson">
          {topics.map((topic) => {
            const isSelected = topic.id === selectedId;
            return (
              <button
                key={topic.id}
                type="button"
                className={`lesson-card ${isSelected ? "is-selected" : ""} ${topic.playable ? "" : "is-locked"}`}
                aria-pressed={isSelected}
                disabled={!topic.playable}
                data-sfx="click"
                onClick={() => setSelectedId(isSelected ? null : topic.id)}
              >
                <span className="lesson-card-name">{topic.name.toUpperCase()}</span>
                {!topic.playable && (
                  <span className="lesson-card-lock">STUDY 1 CHAPTER TO PLAY</span>
                )}
                <span className="lesson-card-check" aria-hidden="true">
                  {isSelected && (
                    <svg viewBox="0 0 24 24">
                      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
              </button>
            );
          })}
        </Carousel>
      )}

      <p className="start-caption">
        {selected
          ? `${selected.name.toUpperCase()} SELECTED`
          : ready && topics.length > 0 && playable.length === 0
            ? "STUDY 1 CHAPTER OF A LESSON TO PLAY"
            : "SELECT A LESSON TO START ADVENTURE"}
      </p>
      <PotionPanel />
      <StartButton
        disabled={!selected}
        onClick={() => transitionTo(`/play/adventure/start?topics=${selected.id}`)}
      />
    </section>
  );
}
