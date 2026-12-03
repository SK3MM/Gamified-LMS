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

export function loadEnv(file = join(here, ".env")) {
  if (!existsSync(file)) {
    console.error(`No env file at ${file}`);
    console.error("Create it there (the name is exactly \".env\", no .txt) — see server/.env.example.");
    return;
  }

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
