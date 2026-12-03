import { Navigate, useParams } from "react-router-dom";
import Adventure from "./Adventure";
import DailyQuest from "./DailyQuest";
import Emperor from "./Emperor";

const PAGES = {
  adventure: Adventure,
  "daily-quest": DailyQuest,
  emperor: Emperor,
};

// Adventure / Daily Quest / Emperor.
export default function PlaySection() {
  const { sectionId } = useParams();

  // the old Weekly Boss is now the Emperor
  if (sectionId === "weekly-boss") return <Navigate to="/play/emperor" replace />;

  const Page = PAGES[sectionId];
  if (!Page) return <Navigate to="/play" replace />;

  return <Page />;
}
