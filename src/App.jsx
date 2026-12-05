import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import AnimatedBackground from "./components/AnimatedBackground";
import DotGrid from "./components/DotGrid";
import RotateNotice from "./components/RotateNotice";
import { useHero } from "./context/heroContext";
import { useTheme } from "./context/themeContext";
import { getPageLayout, resolveBackground } from "./config/pageLayout";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Username from "./pages/Username";
import CharacterSelect from "./pages/CharacterSelect";
import Home from "./pages/Home";
import Library from "./pages/Library";
import Study from "./pages/Study";
import Chapter from "./pages/Chapter";
import Progress from "./pages/Progress";
import Play from "./pages/Play";
import PlaySection from "./pages/PlaySection";
import Shop from "./pages/Shop";
import Game from "./pages/Game";
import LessonPick from "./pages/LessonPick";

function App() {
  const location = useLocation();
  const { activeHero, username } = useHero();
  const { mode } = useTheme();

  // Which pages get the DotGrid / animated background is set in
  // src/config/pageLayout.js — nothing is hard-coded here.
  const { dotGrid, background } = getPageLayout(location.pathname);
  const backgroundProps = resolveBackground(background, {
    hero: activeHero,
    username,
    theme: mode,
  });

  return (
    <>
      {/* Study is the one screen that also works in portrait */}
      {!location.pathname.startsWith("/study") && <RotateNotice />}
      {backgroundProps && <AnimatedBackground {...backgroundProps} />}
      {dotGrid && <DotGrid />}

      <main className="content">
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/username" element={<Username />} />
          <Route path="/character-selection" element={<CharacterSelect />} />
          <Route path="/home" element={<Home />} />
          <Route path="/library" element={<Library />} />
          <Route path="/study/:topicId" element={<Study />} />
          <Route path="/study/:topicId/:chapterId" element={<Chapter />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/play" element={<Play />} />
          <Route path="/play/emperor/pick" element={<LessonPick />} />
          <Route path="/play/:sectionId" element={<PlaySection />} />
          <Route path="/play/:sectionId/start" element={<Game />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
