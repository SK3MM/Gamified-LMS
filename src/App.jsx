import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import AnimatedBackground from "./components/AnimatedBackground";
import DotGrid from "./components/DotGrid";
import RotateNotice from "./components/RotateNotice";
import { useHero } from "./context/heroContext";
import { getPageLayout, resolveBackground } from "./config/pageLayout";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Username from "./pages/Username";
import CharacterSelect from "./pages/CharacterSelect";
import Home from "./pages/Home";

function App() {
  const location = useLocation();
  const { activeHero, username } = useHero();

  // Which pages get the DotGrid / animated background is set in
  // src/config/pageLayout.js — nothing is hard-coded here.
  const { dotGrid, background } = getPageLayout(location.pathname);
  const backgroundProps = resolveBackground(background, { hero: activeHero, username });

  return (
    <>
      <RotateNotice />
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
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
