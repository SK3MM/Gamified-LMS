import { useEffect, useState } from "react";
import { getThemeIcons } from "../lib/themeIcons";
import { useTheme } from "../context/themeContext";

// Pop-up opened by the trash icon in the Library. Pick a lesson, confirm,
// and it is deleted (chapters, progress and match stats included).
export default function DeleteLessonModal({ topics, onDelete, onClose }) {
  const { mode } = useTheme();
  const icons = getThemeIcons(mode);
  const [confirmId, setConfirmId] = useState(null);

  // Escape closes the pop-up
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="topic-modal-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="topic-modal delete-modal" role="dialog" aria-modal="true" aria-label="Delete a lesson">
        <button type="button" className="topic-modal-close" aria-label="Close" onClick={onClose}>
          <img src={icons.return} alt="Return" draggable="false" />
        </button>

        <h2 className="delete-modal-title">DELETE A LESSON</h2>

        {topics.length === 0 && <p className="delete-modal-empty">NO LESSONS TO REMOVE.</p>}

        <ul className="delete-modal-list">
          {topics.map((topic) => {
            const asking = confirmId === topic.id;
            return (
              <li key={topic.id} className={asking ? "is-asking" : ""}>
                <span className="delete-modal-name">{topic.name.toUpperCase()}</span>

                {!asking && (
                  <button
                    type="button"
                    className="delete-modal-remove"
                    aria-label={`Delete ${topic.name}`}
                    onClick={() => setConfirmId(topic.id)}
                  >
                    [ DELETE ]
                  </button>
                )}

                {asking && (
                  <span className="delete-modal-confirm">
                    <span>DELETE THIS LESSON?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(topic.id);
                        setConfirmId(null);
                      }}
                    >
                      YES
                    </button>
                    <button type="button" className="is-ghost" onClick={() => setConfirmId(null)}>
                      NO
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
