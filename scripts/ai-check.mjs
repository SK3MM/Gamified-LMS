// `node scripts/ai-check.mjs` — tests the Gemini key + model the server uses
// and prints the REAL answer from Google. Never prints the key.
// Put this file in the project's scripts/ folder (next to db-check.mjs).
import { loadEnv } from "../server/env.js";

loadEnv();

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("\nGEMINI_API_KEY is not set in server/.env");
  process.exit(1);
}

<<<<<<< HEAD
import { modelChain } from "../server/ai.js";

// every model the server can use, in the order it tries them
const models = modelChain();
=======
const models = [
  ...new Set(
    [process.env.GEMINI_MODEL, process.env.GEMINI_FALLBACK_MODEL, "gemini-3.5-flash-lite", "gemini-flash-latest"].filter(Boolean)
  ),
];
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc

console.log(`\nKey: ${key.slice(0, 3)}... (${key.length} characters)`);

for (const model of models) {
  const started = Date.now();
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: 'Reply with only this JSON: {"ok": true}' }] }],
<<<<<<< HEAD
          generationConfig: /^gemma/i.test(model) ? {} : { responseMimeType: "application/json" },
=======
          generationConfig: { responseMimeType: "application/json" },
>>>>>>> 1031d0a1f2a3eab055ebc803a94555e44ceddedc
        }),
        signal: AbortSignal.timeout(30_000),
      }
    );
    const body = await response.text();
    const ms = Date.now() - started;

    if (response.ok) {
      const text = JSON.parse(body)?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") ?? "";
      console.log(`\n[OK]   ${model}  (${ms} ms)  ->  ${text.trim().slice(0, 80) || "(empty answer)"}`);
    } else {
      let reason = body.slice(0, 400);
      try {
        const error = JSON.parse(body).error;
        const info = (error.details ?? []).find((d) => d.reason)?.reason;
        reason = `${error.status ?? ""} ${info ? `[${info}] ` : ""}${error.message ?? ""}`.trim();
      } catch {
        /* keep the raw text */
      }
      console.log(`\n[FAIL] ${model}  HTTP ${response.status}  (${ms} ms)\n       ${reason}`);
    }
  } catch (error) {
    console.log(`\n[FAIL] ${model}  ${error?.name === "TimeoutError" ? "no answer in 30 s" : error?.message}`);
  }
}
console.log("");
