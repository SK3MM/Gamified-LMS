import { createServer } from "node:http";
import { existsSync, createReadStream, statSync } from "node:fs";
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

const here = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(here, "..", "dist");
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
route("GET", "/api/health", async () => ({ body: { ok: true, ai: aiConfigured() } }));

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
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
};

function serveStatic(req, res, pathname) {
  if (!existsSync(DIST) || (req.method !== "GET" && req.method !== "HEAD")) {
    send(res, 404, { error: "NOT_FOUND", message: "NOT FOUND." });
    return;
  }

  const wanted = normalize(join(DIST, decodeURIComponent(pathname)));
  const inside = wanted === DIST || wanted.startsWith(DIST + sep);
  const isFile = inside && existsSync(wanted) && statSync(wanted).isFile();
  const file = isFile ? wanted : join(DIST, "index.html"); // the app's own routes
  const type = MIME[extname(file)] ?? "application/octet-stream";
  const cache = file.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache";

  res.writeHead(200, { "Content-Type": type, "Cache-Control": cache });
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

server.listen(PORT, () => {
  console.log(`UNFORM server on http://localhost:${PORT}`);
  console.log(aiConfigured() ? "AI: Gemini key found." : "AI: GEMINI_API_KEY is missing — lessons cannot be created.");
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    server.close();
    await closeDb();
    process.exit(0);
  });
}
