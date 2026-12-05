import { inflateRawSync } from "node:zlib";

// ---------------------------------------------------------------------------
// READING UPLOADED FILES (no extra dependencies)
// ---------------------------------------------------------------------------
// PDFs go to the AI as they are (the model reads them accurately).
// TXT is read directly. DOCX and PPTX are ZIP archives of XML: we unzip them
// and pull the text out here, so every chapter prompt gets real source text
// instead of re-uploading the whole file. Keeping the text on our side is what
// makes chapter-by-chapter generation fast and accurate.
// ---------------------------------------------------------------------------

export class DocumentError extends Error {}

const MAX_CHARS = 300_000;

const tidy = (text) =>
  text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_CHARS);

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

// ---------- a small ZIP reader (DOCX / PPTX are ZIP files) ----------
function findEndOfCentralDirectory(buffer) {
  const earliest = Math.max(0, buffer.length - 22 - 0xffff);
  for (let i = buffer.length - 22; i >= earliest; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

export function unzip(buffer) {
  if (buffer.length < 22) throw new DocumentError("THE FILE IS EMPTY.");
  const eocd = findEndOfCentralDirectory(buffer);
  if (eocd === -1) throw new DocumentError("THE FILE IS NOT A ZIP ARCHIVE.");

  const count = buffer.readUInt16LE(eocd + 10);
  const directoryOffset = buffer.readUInt32LE(eocd + 16);
  if (directoryOffset === 0xffffffff) throw new DocumentError("THE FILE IS TOO LARGE.");

  const files = new Map();
  let pointer = directoryOffset;

  for (let i = 0; i < count; i += 1) {
    if (pointer + 46 > buffer.length || buffer.readUInt32LE(pointer) !== 0x02014b50) break;

    const method = buffer.readUInt16LE(pointer + 10);
    const compressedSize = buffer.readUInt32LE(pointer + 20);
    const nameLength = buffer.readUInt16LE(pointer + 28);
    const extraLength = buffer.readUInt16LE(pointer + 30);
    const commentLength = buffer.readUInt16LE(pointer + 32);
    const localOffset = buffer.readUInt32LE(pointer + 42);
    // a few writers (PowerShell's Compress-Archive, old tools) use backslashes
    const name = buffer.toString("utf8", pointer + 46, pointer + 46 + nameLength).replace(/\\/g, "/");

    pointer += 46 + nameLength + extraLength + commentLength;

    if (compressedSize === 0xffffffff || localOffset === 0xffffffff) continue;
    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) continue;

    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const raw = buffer.subarray(start, start + compressedSize);

    try {
      if (method === 0) files.set(name, Buffer.from(raw));
      else if (method === 8) files.set(name, inflateRawSync(raw));
    } catch {
      /* one unreadable entry is not worth failing the whole file */
    }
  }

  return files;
}

// ---------- DOCX ----------
export function docxToText(buffer) {
  const files = unzip(buffer);
  const document = files.get("word/document.xml");
  if (!document) throw new DocumentError("THIS WORD FILE HAS NO READABLE TEXT.");

  const xml = document.toString("utf8");
  const text = xml
    .replace(/<w:tab\b[^>]*\/>/g, "\t")
    .replace(/<w:br\b[^>]*\/>/g, "\n")
    .replace(/<\/w:p>/g, "\n\n")
    .replace(/<[^>]+>/g, "");

  return tidy(decodeEntities(text));
}

// ---------- PPTX ----------
export function pptxToText(buffer) {
  const files = unzip(buffer);
  const slides = [...files.keys()]
    .map((name) => ({ name, number: Number((name.match(/^ppt\/slides\/slide(\d+)\.xml$/) ?? [])[1]) }))
    .filter((entry) => Number.isFinite(entry.number))
    .sort((a, b) => a.number - b.number);

  if (slides.length === 0) throw new DocumentError("THIS PRESENTATION HAS NO READABLE SLIDES.");

  const parts = slides.map(({ name, number }) => {
    const xml = files.get(name).toString("utf8");
    const runs = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
      .map((match) => decodeEntities(match[1]))
      .filter((run) => run.trim());
    const notes = files.get(`ppt/notesSlides/notesSlide${number}.xml`);
    const noteRuns = notes
      ? [...notes.toString("utf8").matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
          .map((match) => decodeEntities(match[1]))
          .filter((run) => run.trim() && !/^\d+$/.test(run.trim()))
      : [];

    return [`SLIDE ${number}`, runs.join(" "), noteRuns.length ? `NOTES: ${noteRuns.join(" ")}` : ""]
      .filter(Boolean)
      .join("\n");
  });

  return tidy(parts.join("\n\n"));
}

export const plainToText = (buffer) => tidy(buffer.toString("utf8"));

// extension -> the job, used by the upload route
export const SUPPORTED_EXTENSIONS = ["pdf", "txt", "docx", "pptx"];
