// ---------------------------------------------------------------------------
// SERVER-SENT EVENTS
// ---------------------------------------------------------------------------
// The Library and the Study page listen on /api/lessons/events. Whenever a
// chapter is published (or the quiz bank of a chapter is ready) the server
// pushes the player's fresh lesson list down the open connection, so chapters
// appear without refreshing the page. Plain polling is the fallback in the
// browser when the connection cannot be opened.
// ---------------------------------------------------------------------------

const clients = new Map(); // userId -> Set<{ req, res }>

export function addClient(userId, req, res) {
  const set = clients.get(userId) ?? new Set();
  set.add({ req, res });
  clients.set(userId, set);

  req.on("close", () => {
    for (const client of [...set]) if (client.res === res) set.delete(client);
    if (set.size === 0) clients.delete(userId);
  });
}

export const hasClients = (userId) => (clients.get(userId)?.size ?? 0) > 0;

export function writeEvent(res, payload) {
  try {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

export function publish(userId, payload) {
  const set = clients.get(userId);
  if (!set) return;
  for (const client of [...set]) {
    if (!writeEvent(client.res, payload)) set.delete(client);
  }
  if (set.size === 0) clients.delete(userId);
}

// Keeps proxies and browsers from closing a quiet connection.
const heartbeat = setInterval(() => {
  for (const set of clients.values()) {
    for (const client of [...set]) {
      try {
        client.res.write(": ping\n\n");
      } catch {
        set.delete(client);
      }
    }
  }
}, 25_000);
heartbeat.unref();
