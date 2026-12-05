import { usePageTransition } from "../context/transitionContext";
import { useTheme } from "../context/themeContext";
import { getThemeIcons } from "../lib/themeIcons";

// The back link at the top-left of the sub screens (the "<< RETURN" artwork).
export default function ReturnLink({ to }) {
  const { transitionTo } = usePageTransition();
  const { mode } = useTheme();
  const icons = getThemeIcons(mode);

  return (
    <button
      type="button"
      className="return-link"
      aria-label="Return"
      onClick={() => transitionTo(to)}
    >
      <img src={icons.return} alt="" draggable="false" />
    </button>
  );
}
