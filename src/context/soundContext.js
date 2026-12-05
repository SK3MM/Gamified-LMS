import { createContext, useContext } from "react";

// Volume sliders in the settings (all 0-100):
//   master    — scales everything
//   home      — BGM on Home, Shop, Progress and character selection
//   study     — BGM in the Library and while studying
//   ingame    — BGM on the mode screens and in battle
//   character — the characters' voice lines
//   sfx       — click / selection / transition sounds
export const DEFAULT_VOLUMES = {
  master: 100,
  home: 20,
  study: 20,
  ingame: 20,
  character: 100,
  sfx: 100,
};

export const SoundContext = createContext({
  playVoice: () => {},
  playHero: () => {},
  playSfx: () => {},
<<<<<<< HEAD
  playClip: () => {},
=======
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
  stopVoice: () => {},
  volumes: DEFAULT_VOLUMES,
  setVolume: () => {},
});

export function useSound() {
  return useContext(SoundContext);
}
