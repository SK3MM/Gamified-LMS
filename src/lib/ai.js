// ---------------------------------------------------------------------------
// AI (Google AI Studio / Gemini)
// ---------------------------------------------------------------------------
// Put the key in .env:
//     VITE_GEMINI_API_KEY=...            (from Google AI Studio)
//     VITE_GEMINI_MODEL=gemini-flash-latest   (optional)
//
// Without a key every caller falls back to its on-device version, so the app
// keeps working. NOTE: a VITE_ key is visible in the browser. That is fine
// for a school project, but move this call behind a backend before sharing
// the app publicly.
// ---------------------------------------------------------------------------

const KEY = import.meta.env.VITE_GEMINI_API_KEY;
const MODEL = import.meta.env.VITE_GEMINI_MODEL || "gemini-flash-latest";
const TIMEOUT_MS = 60000;

export const aiAvailable = () => Boolean(KEY);

// file -> { mimeType, data (base64) } for sending a PDF along with a prompt.
export function fileToInline(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve({ mimeType: file.type || "application/pdf", data: result.split(",")[1] });
    };
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

// Sends a prompt and returns the parsed JSON answer. Throws on any failure.
export async function askJson(prompt, { inline = null } = {}) {
  if (!KEY) throw new Error("NO_AI_KEY");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  const parts = [];
  if (inline) parts.push({ inlineData: inline });
  parts.push({ text: prompt });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) throw new Error(`AI request failed (${response.status})`);

    const data = await response.json();
    const text = (data?.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("");

    return JSON.parse(text.replace(/```json|```/g, "").trim());
  } finally {
    clearTimeout(timer);
  }
}
