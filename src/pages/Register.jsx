import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/Register.css";
import { register } from "../lib/session";
import { EDUCATION_LEVELS } from "../../shared/gameRules.js";

// How long "ACCOUNT SUCCESSFULLY CREATED" shows before moving on to Login.
const SUCCESS_MS = 3000;

export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(false);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    educationLevel: "", // decides how the AI writes the lessons
  });

  const [error, setError] = useState("");

  const navigate = useNavigate();

  // after the account is created, show the message, then go to Login
  useEffect(() => {
    if (!created) return undefined;
    const timer = setTimeout(() => navigate("/login", { replace: true }), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [created, navigate]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  }

  async function handleRegister(event) {
    event.preventDefault();

    setError("");

    const email = formData.email.trim().toLowerCase();

    if (formData.password !== formData.confirmPassword) {
      setError("PASSWORDS DO NOT MATCH");
      return;
    }

    if (formData.password.length < 8) {
      setError("PASSWORD MUST BE AT LEAST 8 CHARACTERS");
      return;
    }

    if (!formData.educationLevel) {
      setError("CHOOSE YOUR EDUCATION LEVEL");
      return;
    }

    setLoading(true);

    try {
      // The account is created but the player is not signed in: they log in next.
      await register({
        email,
        password: formData.password,
        educationLevel: formData.educationLevel,
      });

      setCreated(true);
    } catch (err) {
      console.error(err);
      setError(err.message.toUpperCase());
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <section className="register-container">
        <div className="register-card register-success" role="status">
          <h1 className="register-title">ACCOUNT SUCCESSFULLY CREATED</h1>

          <p className="register-success-text">YOU CAN NOW LOG IN.</p>

          <button
            type="button"
            className="register-button"
            onClick={() => navigate("/login", { replace: true })}
          >
            LOGIN
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="register-container">
      <div className="register-card">

        <h1 className="register-title">CREATE ACCOUNT</h1>

        <form className="register-form" onSubmit={handleRegister}>

          <input
            type="email"
            name="email"
            placeholder="EMAIL ADDRESS"
            value={formData.email}
            onChange={handleChange}
            autoComplete="email"
            required
          />

          <div className="register-password">
            <input
              type={showPassword ? "text" : "password"}
              name="password"
              placeholder="PASSWORD"
              value={formData.password}
              onChange={handleChange}
              autoComplete="new-password"
              minLength={8}
              required
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "HIDE" : "SHOW"}
            </button>
          </div>

          <div className="register-password">
            <input
              type={showConfirm ? "text" : "password"}
              name="confirmPassword"
              placeholder="CONFIRM PASSWORD"
              value={formData.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              required
            />

            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
            >
              {showConfirm ? "HIDE" : "SHOW"}
            </button>
          </div>

          {/* Education level: the AI writes the lessons and questions for it */}
          <fieldset className="register-levels">
            <legend>EDUCATION LEVEL</legend>

            {EDUCATION_LEVELS.map((level) => (
              <label
                key={level.id}
                className={`register-level ${formData.educationLevel === level.id ? "is-selected" : ""}`}
              >
                <input
                  type="radio"
                  name="educationLevel"
                  value={level.id}
                  checked={formData.educationLevel === level.id}
                  onChange={handleChange}
                  required
                />
                <span>{level.label}</span>
              </label>
            ))}
          </fieldset>

          {error && (
            <p className="register-message">{error}</p>
          )}

          <button
            type="submit"
            className="register-button"
            disabled={loading}
          >
            {loading ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
          </button>

        </form>

        <div className="register-footer">
          <span>ALREADY HAVE AN ACCOUNT?</span>
          <Link to="/login">LOGIN</Link>
        </div>

      </div>
    </section>
  );
}
