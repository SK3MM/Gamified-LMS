import { useEffect, useRef, useState } from "react";
import { Navigate, useParams, useSearchParams } from "react-router-dom";
import { useTopics } from "../lib/topics";
import {
  ENEMY,
  QUIT_COUNTS_AS_LOSS,
  neededCorrect,
  resolveMode,
} from "../lib/gameModes";
import { finishBattle, startBattle } from "../lib/battles";
import { getDailyTopicIds, markNightmareCleared } from "../lib/modes";
import { useHero } from "../context/heroContext";
import { useSound } from "../context/soundContext";
import { usePageTransition } from "../context/transitionContext";
import VolumeSlider from "../components/VolumeSlider";
import GameEnd from "../components/GameEnd";
import defaultBattleArt from "../assets/img/Battle/Character_battle2.png";
import settingsIcon from "../assets/Settings-W.svg";
import "../styles/Game.css";

// Optional battle scenery: drop an image named Battle_bg.(png|jpg|webp) into
// src/assets/img/Battle/ and it is used automatically. Until then the scene
// is drawn with CSS.
const BACKGROUNDS = import.meta.glob("../assets/img/Battle/Battle_bg.*", {
  eager: true,
  import: "default",
});
const SCENE_ART = Object.values(BACKGROUNDS)[0] ?? null;

const REVEAL_MS = 900; // how long the right / wrong answer shows before moving on

const sizeClass = (text) => (text.length > 120 ? "is-long" : text.length > 70 ? "is-medium" : "");

// ---------------------------------------------------------------------------
// Ro=ute wrapper: works out the mode and the lessons, then starts the battle.
//   /play/adventure/start?topics<id>
//   /play/daily-quest/start?topics=<id>,<id>,<id>
//   /play/emperor/start?mode=critical|nightmare&topics=<id>,...
// ---------------------------------------------------------------------------
export default function Game() {
  const { sectionId } = useParams();
  const [params] = useSearchParams();
  const { playable, ready, userId } = useTopics();

  const mode = resolveMode(sectionId, params.get("mode"));
  if (!mode) return <Navigate to="/play" replace />;
  if (!ready) return null;

  let ids = (params.get("topics") || "").split(",").filter(Boolean);
  if (ids.length === 0 && mode.id === "daily-quest") ids = getDailyTopicIds(userId, playable);

  const chosen = [...new Set(ids)]
    .map((id) => playable.find((topic) => topic.id === id)) // only studied lessons
    .filter(Boolean);

  const valid = chosen.length >= mode.lessons.min && chosen.length <= mode.lessons.max;
  if (!valid) {
    return <Navigate to={sectionId === "emperor" ? `/play/emperor/pick?mode=${mode.id}` : `/play/${sectionId}`} replace />;
  }

  return (
    <Battle
      mode={mode}
      sectionId={sectionId}
      lessons={chosen}
      userId={userId}
    />
  );
}

// ---------------------------------------------------------------------------
// The battle
// ---------------------------------------------------------------------------
function Battle({ mode, sectionId, lessons: pickedLessons, userId }) {
  const { transitionTo } = usePageTransition();
  const { activeHero } = useHero();
  const { volumes, setVolume } = useSound();

  const leavePath = `/play/${sectionId}`;

  // the server picks the questions from the lessons' stored quiz banks while
  // the loading screen shows (the AI only writes them if they are missing)
  const [loader] = useState(() =>
    startBattle(
      mode.id,
      pickedLessons.map((lesson) => lesson.id)
    )
  );
  const battleId = useRef(null);
  const [loadMessage, setLoadMessage] = useState("");

  const [phase, setPhase] = useState("loading"); // loading | empty | playing | ended
  const [questions, setQuestions] = useState([]);
  const [plan, setPlan] = useState({ total: 1, needed: 1 }); // questions in this battle / correct ones needed
  const [result, setResult] = useState(null); // "win" | "survived" | "lose"
  const [view, setView] = useState({ index: 0, correct: 0, errors: 0, picked: null, locked: false, fx: null });
  const [menuOpen, setMenuOpen] = useState(false);
  const [quitOpen, setQuitOpen] = useState(false);

  // numbers the timers and handlers read while the screen is changing
  const run = useRef({ index: 0, correct: 0, errors: 0, locked: false, total: 0, needed: 0, recorded: false });
  const barRef = useRef(null);
  const remaining = useRef(mode.seconds);
  const shownIndex = useRef(-1);
  const stepTimer = useRef(null);
  const answerRef = useRef(null);
  const pausedRef = useRef(false);

  const paused = menuOpen || quitOpen;

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => () => clearTimeout(stepTimer.current), []);

  // ----- load the questions -----
  useEffect(() => {
    let ignore = false;

    loader.then(({ battleId: id, questions: loaded }) => {
      if (ignore) return;
      battleId.current = id;
      if (loaded.length === 0) {
        setLoadMessage("THE LESSONS HAVE NO QUESTIONS YET.");
        setPhase("empty");
        return;
      }
      run.current = {
        index: 0,
        correct: 0,
        errors: 0,
        locked: false,
        total: loaded.length,
        needed: neededCorrect(loaded.length, mode),
        recorded: false,
      };
      setQuestions(loaded);
      setPlan({ total: loaded.length, needed: neededCorrect(loaded.length, mode) });
      setPhase("playing");
    }, (error) => {
      if (ignore) return;
      setLoadMessage(error.message || "THE QUESTIONS COULD NOT BE LOADED.");
      setPhase("empty");
    });

    return () => {
      ignore = true;
    };
  }, [loader, mode]);

  // ----- finish: record the match + pay the reward (once) -----
  function finish(outcome) {
    const r = run.current;
    if (r.recorded) return;
    r.recorded = true;

    setResult(outcome);
    setPhase("ended");

    // the server records the match and pays the gold, once per battle
    finishBattle(battleId.current, outcome);
    if (mode.id === "nightmare" && outcome === "win") markNightmareCleared(userId);
  }

  // ----- answering -----
  // choice: 0-3 (or 0-1 for true / false); -1 = the time ran out
  function answer(choice) {
    const r = run.current;
    if (phase !== "playing" || r.locked || r.recorded) return;

    const right = choice === questions[r.index].answerIndex;
    r.locked = true;
    if (right) r.correct += 1;
    else r.errors += 1;

    setView({
      index: r.index,
      correct: r.correct,
      errors: r.errors,
      picked: choice,
      locked: true,
      fx: right ? "hit-enemy" : "hit-hero",
    });

    stepTimer.current = setTimeout(step, REVEAL_MS);
  }

  function step() {
    // a paused game waits (settings / quit overlay open)
    if (pausedRef.current) {
      stepTimer.current = setTimeout(step, 150);
      return;
    }

    const r = run.current;
    let outcome = null;

    if (r.correct >= r.needed) outcome = "win"; // the boss is down
    else if (r.errors >= mode.maxErrors) outcome = "lose"; // the player is down
    else if (r.index + 1 >= r.total) outcome = mode.survivable ? "survived" : "lose";

    if (outcome) {
      finish(outcome);
      return;
    }

    r.index += 1;
    r.locked = false;
    setView({ index: r.index, correct: r.correct, errors: r.errors, picked: null, locked: false, fx: null });
  }

  useEffect(() => {
    answerRef.current = answer;
  });

  // ----- the timer: the long red line runs right -> left -----
  useEffect(() => {
    if (phase !== "playing") return undefined;

    if (shownIndex.current !== view.index) {
      shownIndex.current = view.index;
      remaining.current = mode.seconds;
      if (barRef.current) barRef.current.style.transform = "scaleX(1)";
    }

    if (view.locked || paused) return undefined;

    let frame;
    let last = performance.now();

    function tick(now) {
      remaining.current -= (now - last) / 1000;
      last = now;

      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${Math.max(0, remaining.current / mode.seconds)})`;
      }

      if (remaining.current <= 0) {
        answerRef.current(-1);
        return;
      }
      frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, view.index, view.locked, paused, mode.seconds]);

  // ----- quit -----
  function handleQuit() {
    const r = run.current;
    if (phase === "playing" && QUIT_COUNTS_AS_LOSS && !r.recorded) {
      r.recorded = true;
      finishBattle(battleId.current, "lose");
    }
    clearTimeout(stepTimer.current);
    transitionTo(leavePath);
  }

  // ----- what is on screen -----
  const question = phase === "playing" || phase === "ended" ? questions[view.index] : null;
  const { needed } = plan;

  const playerPercent = Math.max(0, ((mode.maxErrors - view.errors) / mode.maxErrors) * 100);
  const enemyPercent = Math.max(0, ((needed - view.correct) / needed) * 100);

  const heroArt = activeHero?.battle ?? defaultBattleArt;

  function choiceClass(index) {
    if (!view.locked) return "";
    if (index === question.answerIndex) return "is-correct";
    if (index === view.picked) return "is-wrong";
    return "is-dim";
  }

  return (
    <section
      className={`game ${paused ? "is-paused" : ""} ${view.fx ? `fx-${view.fx}` : ""}`}
      style={SCENE_ART ? { "--scene-art": `url(${SCENE_ART})` } : undefined}
    >
      {/* scene: backdrop, hero on the left, the (bigger) enemy on the right */}
      <div className={`game-scene ${SCENE_ART ? "has-art" : ""}`}>
        <div className="game-backdrop" />
        <div className="game-stage">
          <img className="game-hero" src={heroArt} alt="" draggable="false" />
          <img className="game-enemy" src={ENEMY.image} alt={ENEMY.name} draggable="false" />
        </div>
        <div className="game-flash" />
      </div>

      {/* top-left: settings */}
      <div className="game-settings">
        <button
          type="button"
          className="game-gear"
          aria-label="Settings"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <img src={settingsIcon} alt="" draggable="false" />
        </button>

        {menuOpen && (
          <>
            <div className="game-menu-catch" onPointerDown={() => setMenuOpen(false)} />
            <div className="game-menu" role="group" aria-label="Settings">
              <VolumeSlider
                label="BGM"
                value={volumes.ingame}
                onChange={(value) => setVolume("ingame", value)}
              />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setQuitOpen(true);
                }}
              >
                QUIT
              </button>
            </div>
          </>
        )}
      </div>

      {/* solid base behind the timer, the question and the answers */}
      <div className="game-base" aria-hidden="true" />

      {/* top-right: the enemy and its HP (set by the passing score) */}
      <div className="game-enemy-tab">
        <span className="game-enemy-name">{ENEMY.name}</span>
        <div className="game-bar is-enemy" role="progressbar" aria-label="Enemy HP" aria-valuenow={Math.round(enemyPercent)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${enemyPercent}%` }} />
        </div>
      </div>

      {/* bottom-left: the player's HP (the errors left before dying) */}
      <div className="game-player-tab">
        <div className="game-bar is-player" role="progressbar" aria-label="Your HP" aria-valuenow={Math.round(playerPercent)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${playerPercent}%` }} />
        </div>
      </div>

      {/* the timer */}
      <div className="game-timer" aria-hidden="true">
        <i ref={barRef} />
      </div>

      {/* bottom: question on the left, answers on the right */}
      <div className="game-panel">
        <div className="game-question" aria-live="polite">
          <span className="game-lesson">{question ? question.lessonName.toUpperCase() : "\u00A0"}</span>
          <p className={`game-question-text ${question ? sizeClass(question.prompt) : ""}`}>
            {question ? question.prompt : ""}
          </p>
        </div>

        <div className={`game-answers ${question?.type === "tf" ? "is-tf" : ""}`}>
          {question
            ? question.choices.map((choice, index) => (
                <button
                  key={`${question.id}-${index}`}
                  type="button"
                  className={`game-answer ${choiceClass(index)}`}
                  disabled={view.locked || phase !== "playing"}
                  onClick={() => answer(index)}
                >
                  <span>{choice}</span>
                </button>
              ))
            : [0, 1, 2, 3].map((n) => <span className="game-answer is-empty" key={n} />)}
        </div>
      </div>

      {phase === "loading" && (
        <div className="game-overlay is-light">
          <p className="game-message">PREPARING QUESTIONS...</p>
        </div>
      )}

      {phase === "empty" && (
        <div className="game-overlay">
          <div className="game-dialog">
            <p className="game-dialog-title">NO QUESTIONS</p>
            <p className="game-dialog-text">{loadMessage}</p>
            <div className="game-dialog-actions">
              <button type="button" onClick={() => transitionTo(leavePath)}>
                &lt;&lt; RETURN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QUIT: blurs the screen, pauses the game, asks first */}
      {quitOpen && (
        <div className="game-overlay is-blur" role="dialog" aria-modal="true" aria-label="Quit the game">
          <div className="game-dialog">
            <p className="game-dialog-title">Do you want to quit the game?</p>
            <p className="game-dialog-text">This cannot be undone.</p>
            <div className="game-dialog-actions">
              <button type="button" onClick={handleQuit}>
                YES
              </button>
              <button type="button" onClick={() => setQuitOpen(false)}>
                NO
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === "ended" && <GameEnd result={result} onHome={() => transitionTo("/home")} />}
    </section>
  );
}
