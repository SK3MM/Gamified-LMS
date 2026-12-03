import { aiAvailable, askJson } from "./ai";
import { lessonText } from "./chapters";

// ---------------------------------------------------------------------------
// QUESTIONS
// ---------------------------------------------------------------------------
// The AI writes the questions and the answers for a battle. Shape:
//   { id, lessonName, type: "mcq" | "tf", prompt, choices: [..], answerIndex }
//   mcq = 4 choices (1 right, 3 wrong)   tf = ["TRUE", "FALSE"]
//
// loadQuestions() -> { questions, source: "ai" | "local" | "sample" }
// Without an AI key (or if the AI fails) questions are built on the device
// from the lesson text; if a lesson has no text at all, a few SAMPLE questions
// keep the battle playable while testing.
// ---------------------------------------------------------------------------

const TF_SHARE = 0.3; // about 30% true / false, the rest multiple choice
const MAX_LESSON_CHARS = 9000;

const DIFFICULTY_HINT = {
  easy: "easy: direct recall of basic facts",
  normal: "normal: understanding of the main ideas",
  hard: "hard: application and comparing ideas, with tempting wrong answers",
  nightmare: "nightmare: very hard, subtle details and tricky wrong answers",
};

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const TF_CHOICES = ["TRUE", "FALSE"];

function mcq(lessonName, prompt, correct, wrong) {
  const choices = shuffle([correct, ...wrong]);
  return {
    id: crypto.randomUUID(),
    lessonName,
    type: "mcq",
    prompt,
    choices,
    answerIndex: choices.indexOf(correct),
  };
}

function tf(lessonName, prompt, isTrue) {
  return {
    id: crypto.randomUUID(),
    lessonName,
    type: "tf",
    prompt,
    choices: TF_CHOICES,
    answerIndex: isTrue ? 0 : 1,
  };
}

// ---------- AI ----------

function questionPrompt({ lessons, count, difficulty }) {
  const material = lessons
    .map(
      (lesson, i) =>
        `LESSON ${i + 1}: ${lesson.name}\n"""\n${lesson.text.slice(0, MAX_LESSON_CHARS)}\n"""`
    )
    .join("\n\n");

  return `You write quiz questions for a school learning game. Difficulty - ${
    DIFFICULTY_HINT[difficulty] ?? difficulty
  }.

${material}

Write exactly ${count} questions, spread evenly across the lessons. About 70% must
be "multiple_choice" (exactly 4 choices, exactly 1 correct) and about 30%
"true_false". Base every question only on the lesson text above (use the lesson
name if there is no text). Keep each question under 140 characters and each
choice under 60 characters. Never repeat a question.
Reply with ONLY a JSON array, no other text:
[{"lesson": "exact lesson name", "type": "multiple_choice" or "true_false",
  "question": "...", "choices": ["..."], "answer": index of the correct choice}]
For true_false, "choices" must be ["True", "False"].`;
}

function cleanAiQuestions(result, lessonNames) {
  if (!Array.isArray(result)) return [];
  const seen = new Set();
  const out = [];

  for (const item of result) {
    const prompt = String(item?.question ?? "").trim();
    const choices = Array.isArray(item?.choices) ? item.choices.map((c) => String(c).trim()) : [];
    const answer = Number(item?.answer);
    if (!prompt || seen.has(prompt.toLowerCase()) || !Number.isInteger(answer)) continue;

    const lessonName = lessonNames.includes(item.lesson) ? item.lesson : lessonNames[0];
    const isTf = item.type === "true_false" || choices.length === 2;

    if (isTf) {
      if (answer < 0 || answer > 1) continue;
      // "True"/"False" order can differ, so look at the text
      const isTrue = /^t/i.test(choices[answer] ?? (answer === 0 ? "t" : "f"));
      out.push(tf(lessonName, prompt, isTrue));
    } else {
      if (choices.length !== 4 || answer < 0 || answer > 3 || new Set(choices).size !== 4) continue;
      out.push(mcq(lessonName, prompt, choices[answer], choices.filter((_, i) => i !== answer)));
    }
    seen.add(prompt.toLowerCase());
  }
  return out;
}

// ---------- on-device generator ----------

const STOP_WORDS = new Set(
  "about above after again against because before being below between both could does doing during each from further have having here into itself just more most must other over same should some such than that their them then there these they this those through under until very were what when where which while with would your also which whose".split(
    " "
  )
);

function sentencesOf(text) {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.split(" ").length >= 6 && s.length <= 200);
}

function termsOf(sentence) {
  const words = sentence.match(/[A-Za-z][A-Za-z'-]{4,}/g) ?? [];
  return [...new Set(words.filter((w) => !STOP_WORDS.has(w.toLowerCase())))];
}

function replaceFirst(sentence, term, replacement) {
  return sentence.replace(new RegExp(`\\b${term}\\b`), replacement);
}

function localFromLesson(lesson, count) {
  const sentences = shuffle(sentencesOf(lesson.text));
  const pool = [...new Set(sentences.flatMap(termsOf))];
  const questions = [];

  for (const sentence of sentences) {
    if (questions.length >= count) break;

    const terms = termsOf(sentence).sort((a, b) => b.length - a.length);
    const term = terms[0];
    if (!term) continue;

    const others = shuffle(pool.filter((word) => word.toLowerCase() !== term.toLowerCase()));
    const wantsTf = Math.random() < TF_SHARE || others.length < 3;

    if (wantsTf) {
      const makeFalse = others.length > 0 && Math.random() < 0.5;
      questions.push(
        tf(lesson.name, makeFalse ? replaceFirst(sentence, term, others[0]) : sentence, !makeFalse)
      );
    } else {
      questions.push(mcq(lesson.name, replaceFirst(sentence, term, "_____"), term, others.slice(0, 3)));
    }
  }
  return questions;
}

// ---------- sample fallback (lessons with no text, testing only) ----------

const SAMPLES = [
  ["What is 7 x 8?", "56", ["54", "48", "63"]],
  ["Which planet is closest to the Sun?", "Mercury", ["Venus", "Mars", "Earth"]],
  ["What gas do plants take in for photosynthesis?", "Carbon dioxide", ["Oxygen", "Nitrogen", "Helium"]],
  ["How many sides does a hexagon have?", "6", ["5", "7", "8"]],
  ["Water boils at 100 degrees Celsius at sea level.", true],
  ["The heart has two chambers.", false],
  ["What is the capital of Japan?", "Tokyo", ["Kyoto", "Osaka", "Seoul"]],
  ["Which is the largest ocean?", "Pacific", ["Atlantic", "Indian", "Arctic"]],
  ["A triangle's angles add up to 180 degrees.", true],
  ["Sound travels faster than light.", false],
  ["What is 144 divided by 12?", "12", ["14", "11", "10"]],
  ["Which part of a cell holds the DNA?", "Nucleus", ["Membrane", "Ribosome", "Vacuole"]],
];

function sampleQuestions(count) {
  return shuffle(SAMPLES)
    .slice(0, count)
    .map(([prompt, a, b]) =>
      typeof a === "boolean" ? tf("SAMPLE", prompt, a) : mcq("SAMPLE", prompt, a, b)
    );
}

// ---------- public ----------

// topics: the lessons of this battle, count: how many questions are wanted.
export async function loadQuestions({ topics, count, difficulty }) {
  const lessons = topics.map((topic) => ({ name: topic.name, text: lessonText(topic) }));
  const names = lessons.map((lesson) => lesson.name);

  if (aiAvailable()) {
    try {
      const result = await askJson(questionPrompt({ lessons, count, difficulty }));
      const questions = cleanAiQuestions(result, names);
      if (questions.length >= Math.ceil(count * 0.6)) {
        return { questions: shuffle(questions).slice(0, count), source: "ai" };
      }
    } catch (error) {
      console.error("AI questions failed, using the on-device version:", error);
    }
  }

  // an even share per lesson, topped up from whichever lessons have more text
  const share = Math.ceil(count / lessons.length);
  let questions = lessons.flatMap((lesson) => localFromLesson(lesson, share));
  if (questions.length < count) {
    const extra = lessons.flatMap((lesson) => localFromLesson(lesson, count));
    questions = [...questions, ...extra.filter((q) => !questions.some((m) => m.prompt === q.prompt))];
  }
  questions = shuffle(questions).slice(0, count);

  if (questions.length > 0) return { questions, source: "local" };
  return { questions: sampleQuestions(count), source: "sample" };
}
