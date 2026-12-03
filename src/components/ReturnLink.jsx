import { usePageTransition } from "../context/transitionContext";
import returnIcon from "../assets/return-B.svg";

// The back link at the top-left of the sub screens (the "<< RETURN" artwork).
export default function ReturnLink({ to }) {
  const { transitionTo } = usePageTransition();

  return (
    <button
      type="button"
      className="return-link"
      aria-label="Return"
      onClick={() => transitionTo(to)}
    >
      <img src={returnIcon} alt="" draggable="false" />
    </button>
  );
}
