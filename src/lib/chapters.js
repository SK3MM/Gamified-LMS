import { aiAvailable, askJson, fileToInline } from "./ai";

// ---------------------------------------------------------------------------
// CHAPTERS
// ---------------------------------------------------------------------------
// After a lesson is added, the AI splits it into chapters:
//     [{ id, title, content }]
// With no AI key the text is split on the device instead (by headings, or by
// size). PDFs can only be read by the AI.
// ---------------------------------------------------------------------------

const MAX_SOURCE_CHARS = 24000; // what is sent to the AI
const MAX_PDF_BYTES = 15 * 1024 * 1024;
const TARGET_CHAPTER_CHARS = 1800;
const MAX_CHAPTERS = 12;

const makeChapter = (title, content) => ({
  id: crypto.randomUUID(),
  title: String(title || "").trim().slice(0, 48).toUpperCase(),
  content: String(content || "").trim(),
});

// ---------- on-device splitter ----------

function isHeading(line) {
  const text = line.trim();
  if (!text || text.length > 60) return false;
  if (/^(chapter|unit|lesson|part|module|section)\s+[\w.]+/i.test(text)) return true;
  if (/^#{1,3}\s+\S/.test(text)) return true;
  if (/^\d+[.)]\s+\S/.test(text) && !/[.!?]$/.test(text)) return true;
  return (
    text === text.toUpperCase() &&
    /[A-Z]/.test(text) &&
    text.split(/\s+/).length <= 8 &&
    !/[.!?]$/.test(text)
  );
}

function splitByHeadings(text) {
  const sections = [];
  let current = null;

  for (const line of text.split("\n")) {
    if (isHeading(line)) {
      current = { title: line.replace(/^#{1,3}\s+/, "").trim(), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim()) {
      current = { title: "", lines: [line] };
      sections.push(current);
    }
  }

  // tiny sections are merged into the one before them
  const merged = [];
  for (const section of sections) {
    const body = section.lines.join("\n").trim();
    const last = merged[merged.length - 1];
    if (last && body.length < 250) {
      last.body += `\n\n${section.title ? `${section.title}\n` : ""}${body}`;
    } else {
      merged.push({ title: section.title, body });
    }
  }
  return merged.filter((section) => section.body);
}

function splitBySize(text) {
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const groups = [];
  let buffer = "";

  for (const paragraph of paragraphs) {
    if (buffer && buffer.length + paragraph.length > TARGET_CHAPTER_CHARS) {
      groups.push(buffer);
      buffer = "";
    }
    buffer = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
  }
  if (buffer) groups.push(buffer);

  return groups.map((body) => ({ title: "", body }));
}

export function splitLocally(rawText) {
  const text = String(rawText || "").replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  let sections = splitByHeadings(text);
  if (sections.length < 2) sections = splitBySize(text);

  return sections
    .slice(0, MAX_CHAPTERS)
    .map((section, i) => makeChapter(section.title || `CHAPTER ${i + 1}`, section.body));
}

// ---------- AI splitter ----------

function chapterPrompt({ name, description, content, fromFile }) {
  const material = content
    ? `Use ONLY this lesson text. Keep its wording; clean it up, do not invent facts:\n"""\n${content.slice(0, MAX_SOURCE_CHARS)}\n"""`
    : fromFile
      ? "Use ONLY the attached document. Keep its wording; do not invent facts."
      : "There is no material, so write the lesson yourself, accurately and clearly.";

  return `You are building a study lesson for a school learning game.
Lesson name: ${name}
${description ? `Student's notes: ${description}\n` : ""}${material}

Split the lesson into 3 to 8 chapters, in a sensible learning order. Each chapter
must be short enough to read in a couple of minutes (about 600-1800 characters).
Reply with ONLY a JSON array, no other text:
[{"title": "short chapter title (max 40 characters)", "content": "the chapter text"}]`;
}

function cleanAiChapters(result) {
  if (!Array.isArray(result)) return [];
  return result
    .filter((item) => item && typeof item.content === "string" && item.content.trim())
    .slice(0, MAX_CHAPTERS)
    .map((item, i) => makeChapter(item.title || `CHAPTER ${i + 1}`, item.content));
}

// { name, description, content (text or null), file (File or null) } -> chapters
export async function buildChapters({ name, description = "", content = null, file = null }) {
  const isPdf = file && file.name.toLowerCase().endsWith(".pdf");

  if (aiAvailable()) {
    try {
      let inline = null;
      if (isPdf && file.size <= MAX_PDF_BYTES) inline = await fileToInline(file);

      if (!isPdf || inline) {
        const result = await askJson(
          chapterPrompt({ name, description, content, fromFile: Boolean(inline) }),
          { inline }
        );
        const chapters = cleanAiChapters(result);
        if (chapters.length > 0) return chapters;
      }
    } catch (error) {
      console.error("AI chapter split failed, using the on-device version:", error);
    }
  }

  const local = splitLocally(content);
  if (local.length > 0) return local;

  // nothing to split: one placeholder chapter so the lesson can still be opened
  if (isPdf) {
    return [makeChapter("PDF NOT READ", "This PDF can only be read by the AI. Add the AI key (VITE_GEMINI_API_KEY) and upload it again.")];
  }
  return [makeChapter("INTRODUCTION", description || `${name}\n\nThis lesson has no text yet.`)];
}

// Text of a whole lesson (used to write quiz questions).
export function lessonText(topic) {
  if (Array.isArray(topic.chapters) && topic.chapters.length > 0) {
    return topic.chapters.map((chapter) => `${chapter.title}\n${chapter.content}`).join("\n\n");
  }
  return [topic.content, topic.description].filter(Boolean).join("\n\n");
}
