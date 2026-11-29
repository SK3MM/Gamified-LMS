import RougeIcon from "../assets/Character_icon1.png";
import RougeImage from "../assets/Character_default1.png";
import RougeHome from "../assets/Character-home-half1.png";

import Icon1 from "../assets/Characters/Character-icon1.jpg";
import Icon2 from "../assets/Characters/Character-icon2.jpg";
import Icon3 from "../assets/Characters/Character-icon3.jpg";
import Icon4 from "../assets/Characters/Character-icon4.jpg";
import Icon5 from "../assets/Characters/Character-icon5.jpg";
import Icon6 from "../assets/Characters/Character-icon6.jpg";
import Icon7 from "../assets/Characters/Character-icon7.jpg";
import Icon8 from "../assets/Characters/Character-icon8.jpg";

// Each hero has 3 images:
//   icon  — roster / avatar icon
//   image — "default" full-body art (character selection)
//   home  — "home_half" half-body art (home screen)
//   color — colour of the hero's title (e.g. ROUGE = red)
//
// The new heroes use Rouge's default / home_half art as PLACEHOLDERS until
// their own art is ready — swap `image` and `home` for each hero when it lands.
const PLACEHOLDER_IMAGE = RougeImage;
const PLACEHOLDER_HOME = RougeHome;
const PLACEHOLDER_QUOTE = "Your story is only just beginning.";

export const HEROES = [
  {
    id: "rouge",
    name: "Rouge",
    title: "THE ROUGE",
    color: "#e03a3e", // red
    quote: "Oh, don't look so troubled. You've only made the inevitable slightly more interesting.",
    icon: RougeIcon,
    image: RougeImage,
    home: RougeHome,
  },
  { id: "hero-1", name: "Hero 1", title: "HERO 1", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon1, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-2", name: "Hero 2", title: "HERO 2", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon2, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-3", name: "Hero 3", title: "HERO 3", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon3, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-4", name: "Hero 4", title: "HERO 4", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon4, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-5", name: "Hero 5", title: "HERO 5", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon5, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-6", name: "Hero 6", title: "HERO 6", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon6, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-7", name: "Hero 7", title: "HERO 7", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon7, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
  { id: "hero-8", name: "Hero 8", title: "HERO 8", color: "#8878b9", quote: PLACEHOLDER_QUOTE, icon: Icon8, image: PLACEHOLDER_IMAGE, home: PLACEHOLDER_HOME },
];

export function getHeroById(id) {
  return HEROES.find((hero) => hero.id === id) ?? null;
}
