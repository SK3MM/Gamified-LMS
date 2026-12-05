import { getThemeIcons } from "../lib/themeIcons";
import { useTheme } from "../context/themeContext";

// The end of a battle (see the blueprint): the scene dims, two slanted bars
// slide in from the sides and overlap (left bar low, right bar high), the
// result fades in on top, and the HOME button appears last.
//   SURVIVED  violet + red   DEFEAT  dark red + red   VICTORY  teal + cyan
const TITLES = { win: "VICTORY", survived: "SURVIVED", lose: "DEFEAT" };

export default function GameEnd({ result, onHome }) {
  const { mode } = useTheme();
  const icons = getThemeIcons(mode);

  return (
    <div className={`game-end is-${result}`} role="dialog" aria-modal="true" aria-label={TITLES[result]}>
      <div className="game-end-dim" />

      <i className="game-end-bar is-left" />
      <i className="game-end-bar is-right" />
      <span className="game-end-title">{TITLES[result]}</span>

      <button type="button" className="game-end-home" data-sfx="click" onClick={onHome} aria-label="Home">
        <img className="home-violet" src={icons.home} alt="" draggable="false" />
        <img className="home-green" src={icons.homeHover} alt="" draggable="false" />
      </button>
    </div>
  );
}
