import { useState } from "react";
import "../styles/Login.css";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../lib/session";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const profile = await login(email.trim().toLowerCase(), password);

      // Away for 24 hours or more: Home plays the character's login line.
      try {
        if (profile.welcomeBack) sessionStorage.setItem("unform:welcome-back", "1");
      } catch {
        /* storage unavailable — the greeting is simply skipped */
      }

      // Resume onboarding where the player left off, otherwise go Home.
      if (!profile.username) {
        navigate("/username", { replace: true });
      } else if (!profile.heroId) {
        navigate("/character-selection", { replace: true });
      } else {
        navigate("/home", { replace: true });
      }
    } catch (err) {
      // wrong password -> INVALID EMAIL OR PASSWORD; also "too many attempts",
      // or "cannot reach the server"
      setError(err.message?.toUpperCase() || "INVALID EMAIL OR PASSWORD");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="login-container">
      <div className="login-card">

        <h1 className="login-title">LOGIN</h1>

        <form className="login-form" onSubmit={handleLogin}>

          <input
            type="email"
            placeholder="EMAIL ADDRESS"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />

          <div className="password-wrapper">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="PASSWORD"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "HIDE" : "SHOW"}
            </button>
          </div>

          {error && (
            <p className="login-message">{error}</p>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={loading}
          >
            {loading ? "LOGGING IN..." : "LOGIN"}
          </button>

        </form>

        <div className="login-footer">
          <span>DON'T HAVE AN ACCOUNT?</span>
          <Link to="/register">REGISTER</Link>
        </div>

      </div>
    </section>
  );
}
