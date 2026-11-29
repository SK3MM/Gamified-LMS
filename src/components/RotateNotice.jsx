import "../styles/RotateNotice.css";

// Phones held upright see this instead of the app (see RotateNotice.css).
// It only shows on small touch screens in portrait.
export default function RotateNotice() {
  return (
    <div className="rotate-notice" role="alert">
      <svg className="rotate-icon" viewBox="0 0 64 64" aria-hidden="true">
        <rect x="20" y="6" width="24" height="42" rx="4" fill="none" stroke="currentColor" strokeWidth="3" />
        <circle cx="32" cy="42" r="1.8" fill="currentColor" />
        <path d="M10 54c6 6 16 8 24 5m0 0-6-1m6 1 1-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p>ROTATE YOUR PHONE FOR BEST EXPERIENCE</p>
    </div>
  );
}
