// Small helpers shared by the route files: errors, JSON body, cookies, and a
// simple in-memory rate limiter.

export class HttpError extends Error {
  // `extra` is merged into the JSON error body (e.g. { reason }).
  constructor(status, code, message, extra = {}) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function send(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(body);
}

// Reads a JSON body. Requiring application/json also keeps other sites from
// posting forms at us (a plain <form> cannot send that content type).
export function readJson(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const type = String(req.headers["content-type"] || "").toLowerCase();
    if (!type.startsWith("application/json")) {
      reject(new HttpError(415, "BAD_CONTENT_TYPE", "BAD REQUEST."));
      return;
    }

    let size = 0;
    let tooLarge = false;
    const chunks = [];

    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true; // keep draining so the reply can still be sent
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });

    req.on("end", () => {
      if (tooLarge) {
        reject(new HttpError(413, "TOO_LARGE", "THE FILE IS TOO LARGE."));
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        const parsed = raw ? JSON.parse(raw) : {};
        resolve(parsed && typeof parsed === "object" ? parsed : {});
      } catch {
        reject(new HttpError(400, "BAD_JSON", "BAD REQUEST."));
      }
    });

    req.on("error", reject);
  });
}

export function parseCookies(header = "") {
  const out = {};
  for (const part of String(header).split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    if (name) out[name] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return out;
}

export function isSecure(req) {
  return (
    process.env.COOKIE_SECURE === "1" ||
    req.socket.encrypted === true ||
    req.headers["x-forwarded-proto"] === "https"
  );
}

export function clientIp(req) {
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || "unknown";
}

// ---------- rate limiting (per process, in memory) ----------
const hits = new Map();

// true while under the limit
export function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}

export const clearRate = (key) => hits.delete(key);

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
}, 10 * 60 * 1000).unref();
