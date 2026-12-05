// The UI artwork comes in two looks, one folder each:
//   environment/light-purple — light mode (the violet / white set)
//   environment/dark-gold    — dark mode  (the gold set)
// Components ask for the current mode's icon, so both looks follow the same
// file tree instead of importing a single colour directly.
import { findAsset } from "./assets";

const PURPLE = "environment/light-purple";
const GOLD = "environment/dark-gold";

export const THEME_ICONS = {
  light: {
    settings: findAsset(PURPLE, "Settings-W"),
    return: findAsset(PURPLE, "return-B"),
    start: findAsset(PURPLE, "start-default"),
    startHover: findAsset(PURPLE, "start-hover"),
    home: findAsset(PURPLE, "home-default"),
    homeHover: findAsset(PURPLE, "home-hover"),
    confirm: findAsset(PURPLE, "confirm-Hover"), // violet (resting)
    confirmPressed: findAsset(PURPLE, "confirm-Default"), // green (pressed)
  },
  dark: {
    settings: findAsset(GOLD, "Settings-G"),
    return: findAsset(GOLD, "Return-G"),
    start: findAsset(GOLD, "Start-default-G"),
    startHover: findAsset(GOLD, "Start-hover-G"),
    home: findAsset(GOLD, "Home-default-G"),
    homeHover: findAsset(GOLD, "Home-hover-G"),
    confirm: findAsset(GOLD, "Confirm-hover-G"), // gold (resting)
    confirmPressed: findAsset(GOLD, "Confirm-default-G"), // green (pressed)
  },
};

export function getThemeIcons(mode) {
  return THEME_ICONS[mode] ?? THEME_ICONS.light;
}
