import { useEffect, useRef, useState } from "react";
import { getThemeIcons } from "../lib/themeIcons";
import { useTheme } from "../context/themeContext";
import {
  ACCEPTED_FILES,
  topicNameFromFile,
  validateTopicFile,
} from "../lib/topics";

// Pop-up opened by the "+" card.
//   choose  -> "Create your topic" / "Upload your topic"
//   create  -> name (+ optional notes)
//   upload  -> PDF, TXT, DOCX or PPTX file
// The lesson is saved as soon as the AI has read the file and planned the
// chapters; chapter 1 appears in the Library while the rest are still written.
export default function TopicModal({ onClose, onAdd }) {
  const { mode } = useTheme();
  const icons = getThemeIcons(mode);
  const [step, setStep] = useState("choose");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState(""); // why the AI refused a lesson
  const [saving, setSaving] = useState(false);
  const fileInput = useRef(null);

  // Escape closes the pop-up
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function goTo(next) {
    setStep(next);
    setMessage("");
    setReason("");
  }

  function handleFileChange(event) {
    const chosen = event.target.files?.[0] ?? null;
    const problem = chosen ? validateTopicFile(chosen) : "";

    if (problem) {
      setFile(null);
      setMessage(problem);
      event.target.value = "";
      return;
    }

    setFile(chosen);
    setMessage("");
    if (chosen && !name.trim()) setName(topicNameFromFile(chosen.name));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    if (!name.trim()) {
      setMessage("GIVE YOUR TOPIC A NAME.");
      return;
    }

    if (step === "upload") {
      const problem = validateTopicFile(file);
      if (problem) {
        setMessage(problem);
        return;
      }
    }

    setSaving(true);
    setReason("");
    try {
      await onAdd({
        name,
        description,
        source: step === "upload" ? "upload" : "created",
        file: step === "upload" ? file : null,
      });
      onClose();
    } catch (error) {
      // "THIS LESSON IS NOT LEARNABLE" / "THIS LESSON IS NOT AVAILABLE" come from the AI check
      setMessage(error.message || "COULD NOT SAVE YOUR TOPIC.");
      setReason(error.data?.reason || "");
      setSaving(false);
    }
  }

  return (
    <div
      className="topic-modal-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="topic-modal" role="dialog" aria-modal="true" aria-label="Add a topic">
        <button type="button" className="topic-modal-close" aria-label="Close" onClick={onClose}>
          <img src={icons.return} alt="Return" draggable="false" />
        </button>

        {step === "choose" && (
          <div className="topic-modal-choices">
            <button type="button" onClick={() => goTo("create")}>
              Create your topic
            </button>
            <span className="topic-modal-or">or</span>
            <button type="button" onClick={() => goTo("upload")}>
              Upload your topic
            </button>
          </div>
        )}

        {step !== "choose" && (
          <form className="topic-modal-form" onSubmit={handleSubmit}>
            <h2>{step === "create" ? "Create your topic" : "Upload your topic"}</h2>

            {step === "upload" && (
              <>
                <input
                  ref={fileInput}
                  type="file"
                  accept={ACCEPTED_FILES}
                  onChange={handleFileChange}
                  hidden
                />
                <button
                  type="button"
                  className="topic-modal-file"
                  onClick={() => fileInput.current?.click()}
                >
                  {file ? file.name : "CHOOSE A PDF, TXT, DOCX OR PPTX FILE"}
                </button>
              </>
            )}

            <input
              type="text"
              placeholder="TOPIC NAME"
              value={name}
              maxLength={40}
              onChange={(event) => {
                setName(event.target.value);
                setMessage("");
              }}
              autoFocus={step === "create"}
            />

            {step === "create" && (
              <textarea
                placeholder="WHAT DO YOU WANT TO LEARN? (OPTIONAL)"
                value={description}
                maxLength={500}
                rows={3}
                onChange={(event) => setDescription(event.target.value)}
              />
            )}

            {message && <p className="topic-modal-message">{message}</p>}
            {reason && <p className="topic-modal-reason">{reason}</p>}

            <p className="topic-modal-reason">
              CHAPTER 1 OPENS AS SOON AS THE AI FINISHES IT. THE NEXT CHAPTERS FOLLOW ONE AT A TIME.
            </p>

            <div className="topic-modal-actions">
              <button type="button" className="is-ghost" onClick={() => goTo("choose")}>
                BACK
              </button>
              <button type="submit" disabled={saving}>
                {saving
                  ? "READING YOUR LESSON..."
                  : step === "create"
                    ? "CREATE"
                    : "UPLOAD"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
