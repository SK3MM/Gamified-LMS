// `npm run db:check` — tests the MongoDB connection and shows what is stored.
// Reads the same server/.env as the server. Prints counts only, never secrets.
import { loadEnv } from "../server/env.js";

loadEnv();

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "unform_lms";

if (!uri) {
  console.error("\nMONGODB_URI is not set. Put it in server/.env (see server/.env.example).");
  process.exit(1);
}

const { MongoClient } = await import("mongodb");

const host = (uri.split("@").pop() || "").split(/[/?]/)[0];
console.log(`\nConnecting to ${host} (database "${dbName}") ...`);

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });

function explain(error) {
  const text = String(error?.message || error);
  if (/bad auth|authentication failed/i.test(text)) {
    return "Wrong username or password. Check Atlas > Database Access. A password with symbols like @ : / ? # must be URL-encoded in the URI.";
  }
  if (/ENOTFOUND|querySrv|EAI_AGAIN/i.test(text)) {
    return "The cluster address could not be found. Copy the connection string again from Atlas > Connect > Drivers, and check your internet.";
  }
  if (/Server selection timed out|ECONNREFUSED|ETIMEDOUT/i.test(text)) {
    return "Atlas blocked the connection. Add your current IP under Atlas > Network Access (your IP changes on a new network).";
  }
  return "See the message above.";
}

try {
  await client.connect();
  const db = client.db(dbName);
  await db.command({ ping: 1 });
  console.log("Connected.\n");

  for (const name of ["users", "sessions", "lessons", "questions", "battles"]) {
    const count = await db.collection(name).countDocuments();
    console.log(`  ${name.padEnd(10)} ${count} document${count === 1 ? "" : "s"}`);
  }

  console.log("\nCollections and indexes are created automatically when the server starts.");
} catch (error) {
  console.error(`Could not connect: ${error.message}\n`);
  console.error(`Hint: ${explain(error)}\n`);
  process.exitCode = 1;
} finally {
  await client.close();
}
