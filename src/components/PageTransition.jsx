import "../styles/Transition.css";

// Two layered, slanted shapes that wipe across the screen left -> right.
//   Layer 1: green   Layer 2: violet (follows with a delay)
export default function PageTransition({ phase = "idle" }) {
  if (phase === "idle") return null;

  return (
    <div className={`page-transition is-${phase}`} aria-hidden="true">
      <div className="wipe wipe-violet" />
      <div className="wipe wipe-green">
        <span className="wipe-label">LOADING</span>
      </div>
    </div>
  );
}
