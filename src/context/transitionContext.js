import { createContext, useContext } from "react";

export const TransitionContext = createContext({
  // transitionTo(path) — plays the diagonal wipe, then lands on `path`.
  transitionTo: () => Promise.resolve(),
  phase: "idle",
});

export function usePageTransition() {
  return useContext(TransitionContext);
}
