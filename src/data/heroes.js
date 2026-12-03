import Default1 from "../assets/img/Default/Character_default1.png";
import Default2 from "../assets/img/Default/Character_default2.png";
import Default3 from "../assets/img/Default/Character_default3.png";
import Default4 from "../assets/img/Default/Character_default4.png";
import Default5 from "../assets/img/Default/Character_default5.png";
import Default6 from "../assets/img/Default/Character_default6.png";
import Default7 from "../assets/img/Default/Character_default7.png";
import Default8 from "../assets/img/Default/Character_default8.png";

import Icon1 from "../assets/img/Icons/Character-icon1.jpg";
import Icon2 from "../assets/img/Icons/Character-icon2.jpg";
import Icon3 from "../assets/img/Icons/Character-icon3.jpg";
import Icon4 from "../assets/img/Icons/Character-icon4.jpg";
import Icon5 from "../assets/img/Icons/Character-icon5.jpg";
import Icon6 from "../assets/img/Icons/Character-icon6.jpg";
import Icon7 from "../assets/img/Icons/Character-icon7.jpg";
import Icon8 from "../assets/img/Icons/Character-icon8.jpg";

import Home1 from "../assets/img/Half/Character_half1.png";
import Home2 from "../assets/img/Half/Character_half2.png";
import Home3 from "../assets/img/Half/Character_half3.png";
import Home4 from "../assets/img/Half/Character_half4.png";
import Home5 from "../assets/img/Half/Character_half5.png";
import Home6 from "../assets/img/Half/Character_half6.png";
import Home7 from "../assets/img/Half/Character_half7.png";
import Home8 from "../assets/img/Half/Character_half8.png";

import voice1 from "../assets/Music/Characters/Character_sound1.ogg";
import voice2 from "../assets/Music/Characters/Character_sound2.ogg";
import voice3 from "../assets/Music/Characters/Character_sound3.ogg";
import voice4 from "../assets/Music/Characters/Character_sound4.ogg";
import voice5 from "../assets/Music/Characters/Character_sound5.ogg";
import voice6 from "../assets/Music/Characters/Character_sound6.ogg";
import voice7 from "../assets/Music/Characters/Character_sound7.ogg";
import voice8 from "../assets/Music/Characters/Character_sound8.ogg";

export const HEROES = [
  { 
    id: "hero-1", 
    name: "Hero 1", 
    title: "THE LUMINARY", 
    color: "#8C6EF5", 
    quote: "Every question holds a secret. Every secrets holds a little magic.", 
    icon: Icon1, 
    image: Default1, 
    home: Home1, 
    voice: voice1 
  },

  { 
    id: "hero-3", 
    name: "Hero 3", 
    title: "THE MAVERICK", 
    color: "#c29219", 
    quote: "I don't follow the rules. I learn them, then find a better way.", 
    icon: Icon2, 
    image: Default2, 
    home: Home2, 
    voice: voice2 
  },

  { 
    id: "hero-4", 
    name: "Hero 4", 
    title: "THE DISCIPLINED", 
    color: "#c61111", 
    quote: "A thousand battles begin with a single decision. Make yours count.", 
    icon: Icon3, 
    image: Default3, 
    home: Home3, 
    voice: voice3 
  },

  { 
    id: "hero-5", 
    name: "Hero 5", 
    title: "THE STRATEGIST", 
    color: "#582c09", 
    quote: "A clever mind needs no sword. It only needs to know where to strike.", 
    icon: Icon4, 
    image: Default4, 
    home: Home4, 
    voice: voice4 
  },

  { 
    id: "hero-6", 
    name: "Hero 6", 
    title: "THE CONQUEROR", 
    color: "#461a3e", 
    quote: "Fear is not my weakness. It is the weapon I lend to others.", 
    icon: Icon5, 
    image: Default5, 
    home: Home5, 
    voice: voice5 
  },

  { 
    id: "hero-7", 
    name: "Hero 7", 
    title: "THE SAGE", 
    color: "#e5d122", 
    quote: "Knowledge is the greatest magic. Everything else is merely its application.", 
    icon: Icon6, 
    image: Default6, 
    home: Home6, 
    voice: voice6 
  },

  { 
    id: "hero-8", 
    name: "Hero 8", 
    title: "THE UNDYING", 
    color: "#1acd17", 
    quote: "You call it death?. I call it an inconvience beneath me.", 
    icon: Icon7, 
    image: Default7, 
    home: Home7, 
    voice: voice7 
  },

    {
    id: "hero-9",
    name: "hero-9",
    title: "THE ROUGE",
    color: "#790608",
    quote: "Oh, don't look so troubled. You've only made the inevitable slightly more interesting.",
    icon: Icon8,
    image: Default8,
    home: Home8,
    voice: voice8,
  },


];

export function getHeroById(id) {
  return HEROES.find((hero) => hero.id === id) ?? null;
}
