import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import HeroProvider from "./context/HeroProvider";
import TransitionProvider from "./context/TransitionProvider";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <HeroProvider>
        <TransitionProvider>
          <App />
        </TransitionProvider>
      </HeroProvider>
    </BrowserRouter>
  </React.StrictMode>
);
 