import { useCallback, useEffect, useRef, useState } from "react";
import { usePageTransition } from "../context/transitionContext";

// How long a pressed card stays popped before the page wipe starts.
const PRESS_MS = 260;

// press(id, path): marks the card as pressed, then opens `path` with the
// diagonal wipe. Ignores further presses while one is in flight.
export default function usePressNavigate(delay = PRESS_MS) {
  const { transitionTo } = usePageTransition();
  const [pressedId, setPressedId] = useState(null);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const press = useCallback(
    (id, path) => {
      if (pressedId) return;
      setPressedId(id);
      timer.current = setTimeout(() => transitionTo(path), delay);
    },
    [pressedId, delay, transitionTo]
  );

  return { pressedId, press };
}
