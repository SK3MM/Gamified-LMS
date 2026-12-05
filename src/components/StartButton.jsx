import { getThemeIcons } from "../lib/themeIcons";
import { useTheme } from "../context/themeContext";
import "../styles/StartButton.css";

// The slanted START button (from the "select" assets). Violet at rest,
// green on hover / press.
export default function StartButton({ onClick, disabled, label = "Start" }) {
  const { mode } = useTheme();
  const icons = getThemeIcons(mode);

  return (
    <button
      type="button"
      className="start-button"
      data-sfx="click"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      <img className="start-violet" src={icons.start} alt="" />
      <img className="start-green" src={icons.startHover} alt="" />
    </button>
  );
}
