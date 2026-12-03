# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.


## Running (MongoDB + AI server)

The app now has a small Node server (`server/`) that holds the MongoDB connection and the Gemini key,
so neither ever reaches the browser.

1. `npm install`
2. Copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI` and `GEMINI_API_KEY`.
   In MongoDB Atlas, allow your IP under **Network Access**.
3. Two terminals:
   - `npm run server`  (API on http://localhost:3001)
   - `npm run dev`     (the app; Vite forwards `/api` to the server)

Production: `npm run build`, then `npm start` — the server also serves the built app.

Folders: `server/` (API, AI prompts, MongoDB), `shared/gameRules.js` (mode rules + education levels,
used by both sides), `src/lib/api.js` (all calls to the server).
