import "../styles/Background.css";

// Roughly how many characters one scrolling strip holds. Keeps every strip
// wider than the screen no matter how long or short the text is.
const TARGET_CHARACTERS = 60;

export default function AnimatedBackground({
  text = "UNFORM",
  rows = 10,
  tilt = -25,
  fontSize,
  gap,
  duration = 250,
  backgroundColor,
  textColor,
}) {
  const repeats = Math.max(2, Math.ceil(TARGET_CHARACTERS / Math.max(text.length, 1)));

  const style = {
    "--bg-tilt": `${tilt}deg`,
    "--bg-inset": tilt === 0 ? "0" : "-60% -50%",
    "--bg-duration": `${duration}s`,
  };
 
  if (fontSize) style["--bg-font-size"] = fontSize;
  if (gap) style["--bg-gap"] = gap;
  if (backgroundColor) style["--bg-color"] = backgroundColor;
  if (textColor) style["--bg-text-color"] = textColor;
 
  return (
    <div className="animated-background" style={style}>
      {/* key={text}: when the text changes the rows re-mount and fade in */}
      <div className="typography-container" key={text}>
        {Array.from({ length: rows }, (_, row) => (
          <div className="typography-row" key={row}>
            <div className="typography-track">
              {[0, 1].map((copy) => (
                <div
                  className="typography-content"
                  key={copy}
                  aria-hidden={copy === 1 ? "true" : undefined}
                >
                  {Array.from({ length: repeats }, (_, i) => (
                    <span key={i}>{text}</span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
