import startViolet from "../assets/start-default.svg"; // violet (resting)
import startGreen from "../assets/start-hover.svg"; // green (hover / pressed)
import "../styles/StartButton.css";

// The slanted START button (from the "select" assets). Violet at rest,
// green on hover / press.
export default function StartButton({ onClick, disabled, label = "Start" }) {
  return (
    <button
      type="button"
      className="start-button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      <img className="start-violet" src={startViolet} alt="" />
      <img className="start-green" src={startGreen} alt="" />
    </button>
  );
}
