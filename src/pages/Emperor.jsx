import { useTopics } from "../lib/topics";
import {
  criticalStatus,
  nightmareStatus,
  readNightmareCleared,
} from "../lib/modes";
import usePressNavigate from "../lib/usePressNavigate";
import ReturnLink from "../components/ReturnLink";
import PotionPanel from "../components/PotionPanel";
import "../styles/SubPage.css";
import "../styles/Play.css";

function LockIcon() {
  return (
    <svg className="play-card-lock" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="2" fill="currentColor" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

// EMPEROR (replaces the weekly boss): CRITICAL and NIGHTMARE.
//   CRITICAL  — locked until the week is up and the library has 3+ lessons.
//   NIGHTMARE — locked below 5 lessons; repeatable only until it is won.
export default function Emperor() {
  const { topics, playable, ready, userId } = useTopics();
  const { pressedId, press } = usePressNavigate();

  const modes = ready
    ? [
        { id: "critical", label: "CRITICAL", status: criticalStatus(playable, undefined, topics) },
        {
          id: "nightmare",
          label: "NIGHTMARE",
          status: nightmareStatus(playable, readNightmareCleared(userId), topics),
        },
      ]
    : [];

  return (
    <section className="sub-page emperor">
      <ReturnLink to="/play" />
      <h1 className="sr-only">Emperor</h1>

      <div className={`play-cards emperor-cards ${pressedId ? "has-pressed" : ""}`}>
        {modes.map((mode) => {
          const { locked, reason } = mode.status;
          return (
            <div className="play-item" key={mode.id}>
              <button
                type="button"
                className={`play-card ${locked ? "is-locked" : ""} ${
                  pressedId === mode.id ? "is-pressed" : ""
                }`}
                disabled={locked}
                data-sfx="click"
                onClick={() =>
                  press(mode.id, `/play/emperor/pick?mode=${mode.id}`)
                }
                aria-label={locked ? `${mode.label} (locked: ${reason})` : mode.label}
              >
                {locked ? (
                  <>
                    <LockIcon />
                    <span className="play-card-reason">{reason}</span>
                  </>
                ) : (
                  <svg className="play-card-icon" viewBox="0 0 48 48" aria-hidden="true">
                    <rect x="6" y="9" width="36" height="30" rx="3" fill="none" stroke="currentColor" strokeWidth="2.5" />
                    <circle cx="17" cy="20" r="3.5" fill="currentColor" />
                    <path d="M8 36l10-10 7 7 6-6 9 9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
              <span className="play-card-name">{mode.label}</span>
            </div>
          );
        })}
      </div>

      <PotionPanel strip note="NO POTIONS IN NIGHTMARE" />
    </section>
  );
}
