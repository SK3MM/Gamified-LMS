// `npm run dev:all` — starts the API server and the Vite app together.
//   API  http://localhost:3001   (MongoDB + AI, restarts when server/ changes)
//   APP  http://localhost:5173   <- open THIS one while developing
// Vite always shows your current code (hot reload), unlike the built copy
// that the API server serves from dist/.
import { spawn } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const vite = join(root, "node_modules", "vite", "bin", "vite.js");

let stopping = false;
const children = [];

function start(name, args) {
  const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit" });
  children.push(child);

  child.on("exit", (code) => {
    if (stopping) return;
    console.error(`\n[dev] ${name} stopped (exit code ${code}). Stopping everything.`);
    stop(code ?? 1);
  });
}

function stop(code = 0) {
  stopping = true;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(code), 200);
}

console.log("\n  API  http://localhost:3001");
console.log("  APP  http://localhost:5173   <- open this one while developing\n");

start("server", ["--watch", "server/index.js"]);
// --strictPort: fail loudly instead of quietly moving to 5174 when 5173 is busy
start("app", [vite, "--port", "5173", "--strictPort"]);

for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
