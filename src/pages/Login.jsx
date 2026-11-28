import { useState } from "react";
import "../styles/Login.css";

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);

  function handleLogin(event) {
    event.preventDefault();

    // Authentication will be connected later.
    console.log("Login form submitted");
  }

  return (
    <section className="login-container">
      <div className="login-card">

        <h1 className="login-title">LOGIN</h1>

        <form className="login-form" onSubmit={handleLogin}>

          <input
            type="text"
            placeholder="USERNAME / EMAIL"
            autoComplete="username"
            required
          />

          <div className="password-wrapper">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="PASSWORD"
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

          <button type="submit" className="login-button">
            LOGIN
          </button>

        </form>

        <div className="login-footer">
          <span>DON'T HAVE AN ACCOUNT?</span>
          <a href="#register">REGISTER</a>
        </div>

      </div>
    </section>
  );
}
