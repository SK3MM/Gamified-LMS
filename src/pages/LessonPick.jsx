import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useTopics } from "../lib/topics";
import { GAME_MODES } from "../lib/gameModes";
import {
  criticalStatus,
  nightmareStatus,
  readNightmareCleared,
} from "../lib/modes";
import { usePageTransition } from "../context/transitionContext";
import Carousel from "../components/Carousel";
import ReturnLink from "../components/ReturnLink";
import StartButton from "../components/StartButton";
import PotionPanel from "../components/PotionPanel";
import "../styles/SubPage.css";
import "../styles/Adventure.css";
import "../styles/LessonPick.css";

// EMPEROR: the player picks 3 lessons for CRITICAL or 5 for NIGHTMARE.
// NIGHTMARE shows the chosen subjects once more before the battle starts.
export default function LessonPick() {
  const [params] = useSearchParams();
  const { transitionTo } = usePageTransition();
  const { topics, playable, ready, userId } = useTopics();
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirming, setConfirming] = useState(false);

  const mode = GAME_MODES[params.get("mode")];
  if (!mode || mode.section !== "emperor") return <Navigate to="/play/emperor" replace />;
  if (!ready) return null;

  // a locked mode cannot be opened from a pasted link either
  const status =
    mode.id === "critical"
      ? criticalStatus(playable, undefined, topics)
      : nightmareStatus(playable, readNightmareCleared(userId), topics);
  if (status.locked) return <Navigate to="/play/emperor" replace />;

  const need = mode.lessons.max;
  const selected = selectedIds
    .map((id) => playable.find((topic) => topic.id === id))
    .filter(Boolean);
  const complete = selected.length === need;

  function toggle(id) {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      return current.length >= need ? current : [...current, id];
    });
  }

  function begin() {
    transitionTo(
      `/play/emperor/start?mode=${mode.id}&topics=${selected.map((topic) => topic.id).join(",")}`
    );
  }

  function handleStart() {
    if (!complete) return;
    if (mode.id === "nightmare") setConfirming(true);
    else begin();
  }

  return (
    <section className="sub-page adventure lesson-pick">
      <ReturnLink to="/play/emperor" />
      <h1 className="sr-only">{mode.label}</h1>

      <Carousel className="adventure-slider" label={`Pick ${need} lessons`}>
        {topics.map((topic) => {
          const isSelected = selectedIds.includes(topic.id);
          const full = !isSelected && selectedIds.length >= need;
          return (
            <button
              key={topic.id}
              type="button"
              className={`lesson-card ${isSelected ? "is-selected" : ""} ${full ? "is-full" : ""} ${topic.playable ? "" : "is-locked"}`}
              aria-pressed={isSelected}
              disabled={!topic.playable}
              data-sfx="click"
              onClick={() => toggle(topic.id)}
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

      <p className="start-caption">
        {complete
          ? `${mode.label} READY`
          : `PICK ${need} LESSONS — ${selected.length}/${need} SELECTED`}
      </p>
      <PotionPanel disabled={mode.id === "nightmare"} />
      <StartButton disabled={!complete} onClick={handleStart} />

      {confirming && (
        <div className="pick-confirm-backdrop">
          <div className="pick-confirm" role="dialog" aria-modal="true" aria-label="Subjects of the battle">
            <h2>NIGHTMARE SUBJECTS</h2>
            <p>THESE SUBJECTS WILL BE TAKEN:</p>
            <ol>
              {selected.map((topic) => (
                <li key={topic.id}>{topic.name.toUpperCase()}</li>
              ))}
            </ol>
            <div className="pick-confirm-actions">
              <button type="button" onClick={begin}>
                BEGIN
              </button>
              <button type="button" className="is-ghost" onClick={() => setConfirming(false)}>
                BACK
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
