import { useMemo } from "react";
import { useTopics } from "../lib/topics";
import { getDailyTopicIds } from "../lib/modes";
import { usePageTransition } from "../context/transitionContext";
import ReturnLink from "../components/ReturnLink";
import StartButton from "../components/StartButton";
import PotionPanel from "../components/PotionPanel";
import "../styles/SubPage.css";
import "../styles/Adventure.css";

// DAILY QUEST: a fast-paced quiz over today's lessons — a fixed random 3 (or
// fewer) of the player's lessons, the same all day.
export default function DailyQuest() {
  const { transitionTo } = usePageTransition();
  const { topics, playable, ready, userId } = useTopics();

  const todays = useMemo(() => {
    if (!ready) return [];
    // only lessons with 1+ chapter studied can be picked
    const ids = getDailyTopicIds(userId, playable);
    return ids.map((id) => playable.find((topic) => topic.id === id)).filter(Boolean);
  }, [ready, userId, playable]);

  return (
    <section className="sub-page daily-quest">
      <ReturnLink to="/play" />
      <h1 className="daily-heading">TOPIC OF THE DAY</h1>

      {ready && todays.length === 0 && (
        <p className="mode-empty">
          {topics.length === 0
            ? "NO LESSONS YET — ADD ONE IN THE LIBRARY."
            : "STUDY 1 CHAPTER OF A LESSON TO PLAY."}
        </p>
      )}

      <div className="daily-cards">
        {todays.map((topic) => (
          <div className="lesson-card is-static" key={topic.id}>
            <span className="lesson-card-name">{topic.name.toUpperCase()}</span>
          </div>
        ))}
      </div>

      <PotionPanel />
      <StartButton
        disabled={todays.length === 0}
        onClick={() =>
          transitionTo(
            `/play/daily-quest/start?topics=${todays.map((topic) => topic.id).join(",")}`
          )
        }
      />
    </section>
  );
}
