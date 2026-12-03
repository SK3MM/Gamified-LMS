
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { updateProfile } from "../lib/session";
import { ApiError } from "../lib/api";
import { usePageTransition } from "../context/transitionContext";
import "../styles/Username.css";

export default function Username() {
  const navigate = useNavigate();
  const { transitionTo } = usePageTransition();

  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    const cleanUsername = username.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,16}$/.test(cleanUsername)) {
      setMessage("USE 3–16 CHARACTERS: LETTERS, NUMBERS, OR UNDERSCORES.");
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      // Save the username to the player's profile.
      await updateProfile({ username: cleanUsername });

      // Continue to character selection (diagonal wipe).
      await transitionTo("/character-selection");

    } catch (error) {
      console.error("Username setup error:", error);

      // not signed in (any more): back to Login
      if (error instanceof ApiError && error.status === 401) {
        navigate("/login", { replace: true });
        return;
      }

      setMessage(
        error.message || "SOMETHING WENT WRONG. PLEASE TRY AGAIN."
      );

      setMessageType("error");

    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="username-container">
      <div className="username-card">

        <h1 className="username-heading">
          WHAT SHOULD WE NAME YOU?
        </h1>

        <form onSubmit={handleSubmit}>

          <input
            type="text"
            placeholder="ENTER USERNAME"
            value={username}
            onChange={(event) => {
              setUsername(event.target.value);
              setMessage("");
            }}
            minLength={3}
            maxLength={16}
            autoComplete="username"
            required
          />

          {message && (
            <p className={`username-message ${messageType}`}>
              {message}
            </p>
          )}

          <button type="submit" disabled={loading}>
            {loading ? "SAVING..." : "CONFIRM"}
          </button>

        </form>

        <p className="username-hint">
          3–16 characters. Letters, numbers, and underscores only.
        </p>

      </div>
    </section>
  );
}
