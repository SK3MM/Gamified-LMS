import BackgroundText from "../styles/SelectionText";
import "../styles/CharacterSelectionBackground.css";
import "../styles/SelectionText.css";

export default function CharacterSelectionBackground({ text }) {
  return (
    <div className="character-background">
      <BackgroundText
        text={text}
        className="character-title"
      />
    </div>
  );
}