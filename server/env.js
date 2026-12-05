// Tiny .env loader (no dependency). Reads server/.env and never overrides
// variables that are already set in the real environment (e.g. on a host).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// Notepad can save a file as UTF-16 or with a BOM; read all of those.
function readText(file) {
  const bytes = readFileSync(file);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.toString("utf16le").replace(/^\uFEFF/, "");
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return bytes.swap16().toString("utf16le").replace(/^\uFEFF/, "");
  return bytes.toString("utf8").replace(/^\uFEFF/, "");
}

// server/.env is the normal place; a .env in the project folder also works.
// A variable that is already set (by the first file, or by the host) wins.
const DEFAULT_FILES = [join(here, ".env"), join(here, "..", ".env")];

function loadFile(file) {
  const found = [];

  for (const line of readText(file).split(/\r?\n/)) {
    if (line.trim().startsWith("#")) continue;
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;

    let value = match[2];
    const quoted =
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"));
    if (quoted && value.length >= 2) value = value.slice(1, -1);

    found.push(`${match[1]}${value ? "" : " (EMPTY)"}`);
    if (!process.env[match[1]]) process.env[match[1]] = value;
  }

  // names only — never the values
  console.log(`Env file ${file} -> ${found.length ? found.join(", ") : "no KEY=value lines found"}`);
}

export function loadEnv(files = DEFAULT_FILES) {
  const present = files.filter((file) => existsSync(file));

  if (present.length === 0) {
    console.error("No .env file found. Looked in:");
    for (const file of files) console.error(`  ${file}`);
    console.error('Create server/.env (the name is exactly ".env", no .txt) — copy server/.env.example.');
    return;
  }

  for (const file of present) loadFile(file);
}
