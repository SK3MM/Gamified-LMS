import { createContext, useContext } from "react";

export const HeroContext = createContext({
  activeHero: null,
  setActiveHeroId: () => {},
  username: "",
  setUsername: () => {},
});

export function useHero() {
  return useContext(HeroContext);
}
