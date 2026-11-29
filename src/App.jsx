import { Navigate, Route, Routes } from "react-router-dom";

import AnimatedBackground from "./components/AnimatedBackground";
import DotGrid from "./components/DotGrid";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Username from "./pages/Username";

function App() {
  return (
    <>
      <AnimatedBackground />
      <DotGrid />

      <main className="content">
        <Routes>
          {/* Default page */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/:username" element={<Username />} />

          {/* Redirect unknown routes */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
