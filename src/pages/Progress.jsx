import { MODE_STATS, SECTIONS, statTotal, useTopics, winRate } from "../lib/topics";
import ReturnLink from "../components/ReturnLink";
import "../styles/SubPage.css";
import "../styles/Progress.css";

const percent = (stat) => `${winRate(stat) ?? 0}%`;

// Adds the stats of several keys together.
function combine(topics, keys) {
  return keys.reduce(
    (sum, key) => {
      const stat = statTotal(topics, key);
      return { played: sum.played + stat.played, wins: sum.wins + stat.wins };
    },
    { played: 0, wins: 0 }
  );
}

const defeated = ({ played, wins }) => played - wins;

const SUB_LABELS = { critical: "CRITICAL", nightmare: "NIGHTMARE" };

// Overall rating on top, topic progression on the left, and one card per
// play mode (win rate / times defeated / matches) on the right. Win rates
// only count the modes — topics only show their progress.
export default function Progress() {
  const { topics, finished, ready } = useTopics();

  // finished lessons leave the Library, but their matches still count
  const everything = [...topics, ...finished];
  const overall = combine(everything, Object.values(MODE_STATS).flat());
  const finishedLessons = finished.length;

  const rating = [
    { label: "WIN RATE", value: percent(overall) },
    { label: "OVER ALL MATCHES", value: overall.played },
    { label: "WON", value: overall.wins },
    { label: "DEFEATED", value: defeated(overall) },
    { label: "LESSONS FINISHED", value: finishedLessons },
  ];

  return (
    <section className="sub-page progress-page">
      <ReturnLink to="/home" />
      <h1 className="sr-only">Progress</h1>

      {ready && (
        <div className="progress-scroll">
          {/* Overall rating */}
          <dl className="progress-overall">
            {rating.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>

          <div className="progress-body">
            {/* Left: topic progression */}
            <div className="progress-topics">
              {topics.length === 0 && (
                <p className="progress-empty">NO TOPICS YET — ADD ONE IN THE LIBRARY.</p>
              )}

              {topics.map((topic) => (
                <article className="progress-topic" key={topic.id}>
                  <header>
                    <div>
                      <h2>{topic.name.toUpperCase()}</h2>
                      <span className="progress-label">Progress</span>
                    </div>
                    <span className="progress-percent">{topic.progress}%</span>
                  </header>

                  <div className="progress-bar" aria-label={`Progress ${topic.progress}%`}>
                    <i style={{ width: `${topic.progress}%` }} />
                  </div>
                </article>
              ))}
            </div>

            {/* Right: one card per mode, stacked */}
            <div className="progress-modes">
              {SECTIONS.map((section) => {
                const keys = MODE_STATS[section.id];
                const split = keys.length > 1;

                // one line per stat; Emperor shows CRITICAL and NIGHTMARE
                const rows = [
                  { label: "WIN RATE", pick: (stat) => percent(stat) },
                  { label: "TIMES DEFEATED", pick: (stat) => defeated(stat) },
                  { label: "MATCHES", pick: (stat) => stat.played },
                ];

                return (
                  <article className="progress-mode" key={section.id}>
                    <h2>{section.label}</h2>
                    <dl>
                      {rows.map((row) => (
                        <div key={row.label}>
                          <dt>{row.label}</dt>
                          {split ? (
                            <dd className="is-split">
                              {keys.map((key) => (
                                <span key={key}>
                                  {SUB_LABELS[key]}: {row.pick(statTotal(everything, key))}
                                </span>
                              ))}
                            </dd>
                          ) : (
                            <dd>{row.pick(combine(everything, keys))}</dd>
                          )}
                        </div>
                      ))}
                    </dl>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
