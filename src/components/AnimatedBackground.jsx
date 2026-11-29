import "../styles/Background.css";

const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export default function AnimatedBackground() {
  return (
    <div className="animated-background">
      <div className="typography-container">
        {rows.map((row) => (
          <div className="typography-row" key={row}>
            <div className="typography-track">
              <div className="typography-content">
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i}>UNFORM</span>
                ))}
              </div>

              <div className="typography-content" aria-hidden="true">
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i}>UNFORM</span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
