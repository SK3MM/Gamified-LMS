// The UI artwork lives in two folders inside theme/, one per look:
//   light-purple — light mode (the original violet set)
//   dark-gold    — dark mode  (the gold set from the blueprint)
// Components ask for the current mode's icon, so both looks track the same
// file tree instead of importing a single colour directly.
import purpleSettings from "./light-purple/Settings-W.svg";
import purpleReturn from "./light-purple/return-B.svg";
import purpleStart from "./light-purple/start-default.svg";
import purpleStartHover from "./light-purple/start-hover.svg";
import purpleHome from "./light-purple/home-default.svg";
import purpleHomeHover from "./light-purple/home-hover.svg";
import purpleConfirm from "./light-purple/confirm-Hover.svg"; // violet (resting)
import purpleConfirmPressed from "./light-purple/confirm-Default.svg"; // green (pressed)

import goldSettings from "./dark-gold/Settings-G.svg";
import goldReturn from "./dark-gold/Return-G.svg";
import goldStart from "./dark-gold/Start-default-G.svg";
import goldStartHover from "./dark-gold/Start-hover-G.svg";
import goldHome from "./dark-gold/Home-default-G.svg";
import goldHomeHover from "./dark-gold/Home-hover-G.svg";
import goldConfirm from "./dark-gold/Confirm-hover-G.svg"; // gold (resting)
import goldConfirmPressed from "./dark-gold/Confirm-default-G.svg"; // green (pressed)

export const THEME_ICONS = {
  light: {
    settings: purpleSettings,
    return: purpleReturn,
    start: purpleStart,
    startHover: purpleStartHover,
    home: purpleHome,
    homeHover: purpleHomeHover,
    confirm: purpleConfirm,
    confirmPressed: purpleConfirmPressed,
  },
  dark: {
    settings: goldSettings,
    return: goldReturn,
    start: goldStart,
    startHover: goldStartHover,
    home: goldHome,
    homeHover: goldHomeHover,
    confirm: goldConfirm,
    confirmPressed: goldConfirmPressed,
  },
};

export function getThemeIcons(mode) {
  return THEME_ICONS[mode] ?? THEME_ICONS.light;
}
