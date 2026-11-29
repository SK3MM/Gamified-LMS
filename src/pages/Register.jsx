import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/Register.css";
import { supabase } from "../lib/supabase";

export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");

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

    const username = formData.username.trim().toLowerCase();
    const email = formData.email.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      setError("USERNAME MUST BE 3-20 CHARACTERS (LETTERS, NUMBERS, UNDERSCORES)");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("PASSWORDS DO NOT MATCH");
      return;
    }

    if (formData.password.length < 8) {
      setError("PASSWORD MUST BE AT LEAST 8 CHARACTERS");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: formData.password,
        options: {
          data: {
            username,
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        navigate(`/${username}`);
      } else {
        setError("ACCOUNT CREATED!");
      }
    } catch (err) {
      if (err.code === "23505") {
        setError("USERNAME IS ALREADY TAKEN");
      } else {
        setError(err.message.toUpperCase());
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="register-container">
      <div className="register-card">

        <h1 className="register-title">CREATE ACCOUNT</h1>

        <form className="register-form" onSubmit={handleRegister}>

          <input
            type="text"
            name="username"
            placeholder="USERNAME"
            value={formData.username}
            onChange={handleChange}
            autoComplete="username"
            maxLength={20}
            required
          />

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
          <Link to="/">LOGIN</Link>
        </div>

      </div>
    </section>
  );
}
