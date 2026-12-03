// ---------------------------------------------------------------------------
// API — every call to the UNFORM server (MongoDB + the AI live behind it).
// ---------------------------------------------------------------------------
// Same-origin: in development Vite forwards /api to the server (see
// vite.config.js), in production the server hands out the built app too, so
// the login cookie "just works" and no key ever reaches the browser.
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(status, code, message, data = {}) {
    super(message);
    this.status = status; // 0 = could not reach the server
    this.code = code;
    this.data = data; // the rest of the server's error body, e.g. { reason }
  }
}

export async function api(path, { method = "GET", body } = {}) {
  let response;

  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: method === "GET" || method === "DELETE" ? undefined : { "Content-Type": "application/json" },
      body: method === "GET" || method === "DELETE" ? undefined : JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "CANNOT REACH THE SERVER. IS IT RUNNING?");
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    /* an empty or non-JSON reply */
  }

  if (!response.ok) {
    const { error, message, ...rest } = data ?? {};
    throw new ApiError(
      response.status,
      error ?? "ERROR",
      message ?? "SOMETHING WENT WRONG. PLEASE TRY AGAIN.",
      rest
    );
  }

  return data ?? {};
}
