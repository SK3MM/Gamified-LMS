import { createContext, useContext } from "react";

export const THEME_KEY = "unform-theme";

export const ThemeContext = createContext({
  mode: "light",
  setMode: () => {},
  toggleMode: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}
