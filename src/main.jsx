import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import HeroProvider from "./context/HeroProvider";
import SoundProvider from "./context/SoundProvider";
import TransitionProvider from "./context/TransitionProvider";
import ThemeProvider from "./context/ThemeProvider";
import "./index.css";
import "./styles/Theme.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <HeroProvider>
          <SoundProvider>
            <TransitionProvider>
              <App />
            </TransitionProvider>
          </SoundProvider>
        </HeroProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
