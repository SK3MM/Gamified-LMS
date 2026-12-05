import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { TransitionContext } from "./transitionContext";
import PageTransition from "../components/PageTransition";
import { useSound } from "./soundContext";

// Timings (ms) — keep in sync with src/styles/Transition.css
const COVER_MS = 750; // green sweeps in, violet follows (0.18s delay)
const HOLD_MS = 450; // screen stays covered while the next page loads
const REVEAL_MS = 750; // green sweeps out, violet follows (0.18s delay)

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Plays the diagonal wipe between onboarding screens:
//   cover  -> navigate while fully covered -> hold (loading) -> reveal
export default function TransitionProvider({ children }) {
  const navigate = useNavigate();
  const { playSfx } = useSound();
  const [phase, setPhase] = useState("idle"); // idle | cover | hold | reveal
  const busy = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const transitionTo = useCallback(
    async (path) => {
      if (busy.current) return;
      busy.current = true;

      playSfx("transition");
      setPhase("cover");
      await wait(COVER_MS);

      navigate(path, { replace: true });
      setPhase("hold");
      await wait(HOLD_MS);

      if (mounted.current) setPhase("reveal");
      await wait(REVEAL_MS);

      if (mounted.current) setPhase("idle");
      busy.current = false;
    },
    [navigate, playSfx]
  );

  const value = useMemo(() => ({ transitionTo, phase }), [transitionTo, phase]);

  return (
    <TransitionContext.Provider value={value}>
      {children}
      <PageTransition phase={phase} />
    </TransitionContext.Provider>
  );
}
