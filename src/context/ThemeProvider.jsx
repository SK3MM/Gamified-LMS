import { useCallback, useEffect, useMemo, useState } from "react";
import { THEME_KEY, ThemeContext } from "./themeContext";

// The two looks: the original cream/violet screen (light) and the dark
// grey/gold one from the blueprint (dark). The choice is kept in
// localStorage and mirrored on <html data-theme="..."> so every stylesheet
// and the animated background can follow it.
function readMode() {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

const THEME_COLORS = { light: "#f1eee6", dark: "#303030" };

export default function ThemeProvider({ children }) {
  const [mode, setMode] = useState(readMode);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = mode;
    root.style.colorScheme = mode;

    try {
      window.localStorage.setItem(THEME_KEY, mode);
    } catch {
      // private mode — the look still applies for this visit
    }

    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", THEME_COLORS[mode]);
  }, [mode]);

  const toggleMode = useCallback(() => {
    setMode((current) => (current === "dark" ? "light" : "dark"));
  }, []);

  const value = useMemo(() => ({ mode, setMode, toggleMode }), [mode, toggleMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
