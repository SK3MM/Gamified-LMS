import { useMemo, useState } from "react";
import { HeroContext } from "./heroContext";
import { getHeroById } from "../data/heroes";

// Shares "which hero is active" (and the player's username) between pages and
// the app-level background, so the background text can follow them.
export default function HeroProvider({ children }) {
  const [activeHeroId, setActiveHeroId] = useState(null);
  const [username, setUsername] = useState("");

  const value = useMemo(
    () => ({
      activeHero: getHeroById(activeHeroId),
      setActiveHeroId,
      username,
      setUsername,
    }),
    [activeHeroId, username]
  );

  return <HeroContext.Provider value={value}>{children}</HeroContext.Provider>;
}
