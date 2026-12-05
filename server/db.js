import { MongoClient } from "mongodb";

// ---------------------------------------------------------------------------
// MongoDB
// ---------------------------------------------------------------------------
// Collections
//   users      { _id, email, passwordHash, educationLevel, username?, heroId?,
//                gold, onboardingCompleted, createdAt }
//   sessions   { _id: sha256(token), userId, expiresAt }             (TTL)
//   lessons    { _id, userId, name, source, level, status, chapters[],
//                doneChapters[], progress, stats, quiz{status,count,attempts},
//                createdAt, ... }
//   lessonSources { _id (= lesson id), userId, text, file }  <- the material
//                each chapter of that lesson is written from
//   questions  { _id, lessonId, userId, difficulty, type, prompt, choices,
//                answerIndex }      <- the stored quiz bank, per lesson
//   battles    { _id, userId, modeId, lessonIds[], total, finishedAt, result } (TTL)
//
// Ids are plain strings (uuid), so the app never has to deal with ObjectId.
// ---------------------------------------------------------------------------

let client = null;
let database = null;

export async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (see server/.env.example).");

  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  database = client.db(process.env.MONGODB_DB || "unform_lms");

  await Promise.all([
    col("users").createIndex({ email: 1 }, { unique: true }),
    col("users").createIndex(
      { username: 1 },
      { unique: true, partialFilterExpression: { username: { $type: "string" } } }
    ),
    col("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    col("lessons").createIndex({ userId: 1, createdAt: 1 }),
    col("questions").createIndex({ lessonId: 1 }),
    col("lessonSources").createIndex({ userId: 1 }),
    col("battles").createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }),
  ]);
}

export const col = (name) => database.collection(name);

export async function closeDb() {
  await client?.close();
}
