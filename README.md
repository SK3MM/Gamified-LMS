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

The app has a small Node server (`server/`) that holds the MongoDB connection and the Gemini key,
so neither ever reaches the browser.

### First time

1. `npm install`
2. Copy `server/.env.example` to `server/.env` and fill it in (see "MongoDB setup" below).
3. `npm run db:check` — tests the MongoDB connection.

### Which command, which address?

| I want to...                         | Run                | Open                    |
| ------------------------------------ | ------------------ | ----------------------- |
| work on the app (always up to date)  | `npm run dev:all`  | http://localhost:5173   |
| run the finished app from the server | `npm start`        | http://localhost:3001   |

`npm run dev:all` starts the API server and Vite together. Open **5173** — Vite shows your current code.

`npm start` builds the app first, then starts the server, which serves the built copy from `dist/`.

### "The server shows the OLD version of the site"

The server on port **3001** only serves what is inside `dist/`, and `dist/` is only updated by
`npm run build`. Starting the server with `npm run server` does not rebuild it, so it keeps showing the
last build. The server now warns about this when it starts:

```
!! The built app in dist/ is OLDER than your source code
```

Fix: stop the server and run `npm start` (it rebuilds). You can also check a running server with
http://localhost:3001/api/health — `"build": { "stale": true }` means the old build is being served.
If the port is busy ("already in use"), an older copy is still running: close it first.
After a rebuild, refresh the page with Ctrl+Shift+R.

### MongoDB setup (Atlas)

1. Create a free cluster at https://cloud.mongodb.com (M0).
2. **Database Access** > Add Database User. Pick a username and password.
   (Use letters and numbers; symbols like `@ : / ? #` must be URL-encoded in the connection string.)
3. **Network Access** > Add IP Address > "Add Current IP Address". Atlas refuses connections from any
   other address. Your IP changes on a new network, so add it again if it stops working.
4. **Database** > Connect > Drivers. Copy the `mongodb+srv://...` string and replace `<password>`.
5. Put it in `server/.env`:

   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@YOUR-CLUSTER.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=unform_lms
   ```

6. `npm run db:check` should print `Connected.` and the document counts.

Nothing has to be created by hand: when the server starts it creates the collections and indexes
(`server/db.js`). Look at your data in Atlas > Browse Collections, in MongoDB Compass (same connection
string), or with `mongosh`.

**Never commit `server/.env`.** It is in `.gitignore`. Only `server/.env.example` (placeholders) is committed.

### Collections

| Collection  | Holds                                                                  |
| ----------- | ---------------------------------------------------------------------- |
| `users`     | email, passwordHash, username, heroId, gold, educationLevel            |
| `sessions`  | login sessions (deleted automatically when they expire)                |
| `lessons`   | one per lesson: chapters (+ build status), progress, stats, `userId`     |
| `lessonSources` | the uploaded text/file each chapter of a lesson is written from    |
| `questions` | the quiz bank, per chapter (`lessonId` + `chapterId`)                   |
| `battles`   | one per match (deleted automatically after 30 days)                    |

All ids are plain strings (UUIDs), not ObjectIds. In `mongosh` write `{ _id: "abc-123" }`, not `ObjectId("...")`.

### Writing a query

Server code uses `col("<collection>")`, which returns the normal MongoDB Node driver collection:

```js
import { col } from "./db.js";

await col("lessons").find({ userId: user._id }).sort({ createdAt: 1 }).toArray();
await col("users").updateOne({ _id: user._id }, { $inc: { gold: 50 } });
```

To add an endpoint, register a route in `server/auth.js`, `lessons.js` or `battles.js`
(`auth: true` gives you the signed-in `user`; return `{ body: ... }`):

```js
route("GET", "/api/leaderboard", { auth: true }, async () => {
  const top = await col("users")
    .find({}, { projection: { _id: 0, username: 1, gold: 1 } })
    .sort({ gold: -1 })
    .limit(10)
    .toArray();
  return { body: { top } };
});
```

The browser never talks to MongoDB. It calls the server through `src/lib/api.js`.

Folders: `server/` (API, AI prompts, MongoDB), `shared/gameRules.js` (mode rules + education levels,
used by both sides), `src/lib/api.js` (all calls to the server), `scripts/` (`dev:all` and `db:check`).
