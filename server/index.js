import { createServer } from "node:http";
import { existsSync, createReadStream, readdirSync, statSync } from "node:fs";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./env.js";

loadEnv();

const { connectDb, closeDb } = await import("./db.js");
const { HttpError, readJson, send } = await import("./http.js");
const { aiConfigured } = await import("./ai.js");
const { default: authRoutes, getUser } = await import("./auth.js");
const { default: lessonRoutes } = await import("./lessons.js");
const { default: battleRoutes } = await import("./battles.js");
const { default: shopRoutes } = await import("./shop.js");

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, "..");
const DIST = resolve(ROOT, "dist");
const PORT = Number(process.env.PORT) || 3001;

// ---------- tiny router ----------
const routes = [];

function route(method, path, options, handler) {
  if (typeof options === "function") [options, handler] = [{}, options];
  const pattern = path.replace(/:([A-Za-z]+)/g, "(?<$1>[^/]+)");
  routes.push({ method, regex: new RegExp(`^${pattern}$`), options, handler });
}

authRoutes(route);
lessonRoutes(route);
battleRoutes(route);
shopRoutes(route);
route("GET", "/api/health", async () => {
  const build = distStatus();
  return {
    body: {
      ok: true,
      ai: aiConfigured(),
      // `stale: true` means this server is serving an OLD build of the app
      build: { exists: build.exists, stale: build.stale, builtAt: build.builtAt && new Date(build.builtAt).toISOString() },
    },
  };
});

async function handleApi(req, res, pathname) {
  let matchedPath = false;

  for (const entry of routes) {
    const match = pathname.match(entry.regex);
    if (!match) continue;
    matchedPath = true;
    if (entry.method !== req.method) continue;

    const params = Object.fromEntries(
      Object.entries(match.groups ?? {}).map(([key, value]) => [key, decodeURIComponent(value)])
    );

    let user = null;
    if (entry.options.auth) {
      user = await getUser(req);
      if (!user) throw new HttpError(401, "NOT_SIGNED_IN", "PLEASE LOG IN.");
    }

    const hasBody = req.method !== "GET" && req.method !== "DELETE";
    const body = hasBody ? await readJson(req, entry.options.maxBytes ?? 64 * 1024) : {};

    const result = await entry.handler({ req, res, params, body, user });
    if (!result) return; // the handler wrote its own response (the SSE stream)
    send(res, result.status ?? 200, result.body ?? {}, result.headers);
    return;
  }

  throw matchedPath
    ? new HttpError(405, "METHOD_NOT_ALLOWED", "BAD REQUEST.")
    : new HttpError(404, "NOT_FOUND", "NOT FOUND.");
}

// ---------- the built app (npm run build) ----------
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
};

// ---------- is the built app older than the source? ----------
// This server only serves what is in dist/. If dist/ was built before your
// latest changes, opening the server shows the OLD version of the site.
const WATCHED = ["src", "shared", "public", "index.html", "vite.config.js"];

function newestChange(target) {
  if (!existsSync(target)) return 0;
  const stat = statSync(target);
  if (!stat.isDirectory()) return stat.mtimeMs;

  let newest = stat.mtimeMs;
  for (const entry of readdirSync(target, { withFileTypes: true })) {
    newest = Math.max(newest, newestChange(join(target, entry.name)));
  }
  return newest;
}

function distStatus() {
  const index = join(DIST, "index.html");
  if (!existsSync(index)) return { exists: false, stale: true, builtAt: null };

  const builtAt = statSync(index).mtimeMs;
  const newestSource = Math.max(...WATCHED.map((name) => newestChange(join(ROOT, name))));
  return { exists: true, stale: newestSource > builtAt + 2000, builtAt };
}

function reportBuild() {
  const build = distStatus();

  if (!build.exists) {
    console.log("No built app in dist/. Development: run `npm run dev:all` and open http://localhost:5173");
    console.log("To serve the app from this server instead: run `npm start` (it builds first).");
    return;
  }

  const when = new Date(build.builtAt).toLocaleString();
  if (build.stale) {
    console.warn("");
    console.warn(`!! The built app in dist/ is OLDER than your source code (built ${when}).`);
    console.warn("!! Opening this server shows that OLD version of the site.");
    console.warn("!! Fix: stop the server and run   npm start   (it rebuilds first)");
    console.warn("!!      or, while developing, run   npm run dev:all   and open http://localhost:5173");
    console.warn("");
  } else {
    console.log(`Serving the built app from dist/ (built ${when}).`);
  }
}

const NO_BUILD_PAGE = `<!doctype html><meta charset="utf-8"><title>UNFORM server</title>
<body style="font-family:sans-serif;max-width:560px;margin:12vh auto;padding:0 16px;line-height:1.5">
<h1>The app has not been built yet</h1>
<p>This is the API server. It serves the website from <code>dist/</code>, which does not exist yet.</p>
<ul><li>Developing: run <code>npm run dev:all</code> and open <a href="http://localhost:5173">http://localhost:5173</a></li>
<li>Serving from this server: run <code>npm start</code> (it builds first).</li></ul></body>`;

function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 404, { error: "NOT_FOUND", message: "NOT FOUND." });
    return;
  }

  if (!existsSync(join(DIST, "index.html"))) {
    const wantsPage = String(req.headers.accept || "").includes("text/html");
    if (wantsPage) {
      res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(NO_BUILD_PAGE);
    } else {
      send(res, 404, { error: "NOT_FOUND", message: "NOT FOUND." });
    }
    return;
  }

  const wanted = normalize(join(DIST, decodeURIComponent(pathname)));
  const inside = wanted === DIST || wanted.startsWith(DIST + sep);
  const isFile = inside && existsSync(wanted) && statSync(wanted).isFile();
  const file = isFile ? wanted : join(DIST, "index.html"); // the app's own routes
  const type = MIME[extname(file)] ?? "application/octet-stream";
  const cache = file.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache";

  // Audio is streamed in ranges: iOS Safari refuses to play it otherwise.
  const size = statSync(file).size;
  const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
  if (range && isFile && size > 0 && (range[1] || range[2])) {
    const start = range[1] === "" ? Math.max(0, size - Number(range[2])) : Number(range[1]);
    const end = range[1] === "" || range[2] === "" ? size - 1 : Math.min(Number(range[2]), size - 1);

    if (start > end || start >= size) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` });
      res.end();
      return;
    }

    res.writeHead(206, {
      "Content-Type": type,
      "Cache-Control": cache,
      "Accept-Ranges": "bytes",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": end - start + 1,
    });
    if (req.method === "HEAD") res.end();
    else createReadStream(file, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, { "Content-Type": type, "Cache-Control": cache, "Accept-Ranges": "bytes", ...(isFile ? { "Content-Length": size } : {}) });
  if (req.method === "HEAD") res.end();
  else createReadStream(file).pipe(res);
}

// ---------- server ----------
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "same-origin");

  try {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname.startsWith("/api/")) await handleApi(req, res, pathname);
    else serveStatic(req, res, pathname);
  } catch (error) {
    if (res.headersSent) {
      res.end();
      return;
    }
    if (error instanceof HttpError) {
      send(res, error.status, { error: error.code, message: error.message, ...error.extra });
      return;
    }
    console.error("Unexpected error:", error);
    send(res, 500, { error: "SERVER_ERROR", message: "SOMETHING WENT WRONG. PLEASE TRY AGAIN." });
  }
});

try {
  await connectDb();
} catch (error) {
  console.error("Could not connect to MongoDB:", error.message);
  process.exit(1);
}

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use: another copy of the server is still running.`);
    console.error("That older copy may be the one showing you the OLD version. Close it first:");
    console.error(`  Windows:   netstat -ano | findstr :${PORT}      then      taskkill /PID <number> /F`);
    console.error(`  Mac/Linux: lsof -ti :${PORT} | xargs kill`);
    process.exit(1);
  }
  throw error;
});

server.listen(PORT, () => {
  console.log(`UNFORM server on http://localhost:${PORT}`);
  reportBuild();
  console.log(aiConfigured() ? "AI: Gemini key found." : "AI: GEMINI_API_KEY is missing — lessons cannot be created.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    server.close();
    await closeDb();
    process.exit(0);
  });
}
