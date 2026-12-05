import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { EDUCATION_LEVEL_IDS } from "../shared/gameRules.js";
import { col } from "./db.js";
import { HttpError, clearRate, clientIp, isSecure, parseCookies, rateLimit } from "./http.js";

const scryptAsync = promisify(scrypt);

const COOKIE = "unform_session";
const SESSION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9_]{3,16}$/;
const HERO_PATTERN = /^hero-\d{1,2}$/;

// ---------- passwords (scrypt, built into Node) ----------
async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = String(stored || "").split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(actual, expected);
}

// Checked when the email is unknown, so "no such account" takes as long as
// "wrong password".
let dummyHash = null;
async function burnTime(password) {
  dummyHash ??= await hashPassword("not-a-real-password");
  await verifyPassword(password, dummyHash);
}

// ---------- sessions ----------
const tokenId = (token) => createHash("sha256").update(token).digest("hex");

async function startSession(req, userId) {
  const token = randomBytes(32).toString("base64url");
  await col("sessions").insertOne({
    _id: tokenId(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * DAY_MS),
  });

  const secure = isSecure(req) ? "; Secure" : "";
  return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 24 * 3600}${secure}`;
}

const clearedCookie = (req) =>
  `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isSecure(req) ? "; Secure" : ""}`;

// -> the signed-in user document, or null
export async function getUser(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (!token) return null;

  const session = await col("sessions").findOne({ _id: tokenId(token) });
  if (!session || session.expiresAt <= new Date()) return null;

  return col("users").findOne({ _id: session.userId });
}

// What the app is allowed to know about a player.
export const toProfile = (user) => ({
  id: user._id,
  email: user.email,
  username: user.username ?? null,
  heroId: user.heroId ?? null,
  gold: user.gold ?? 0,
  educationLevel: user.educationLevel,
  onboardingCompleted: Boolean(user.onboardingCompleted),
  potions: user.potions ?? {},
});

// ---------- routes ----------
export default function authRoutes(route) {
  // Create an account. The player is NOT signed in automatically: the app
  // shows "ACCOUNT SUCCESSFULLY CREATED" and sends them to Login.
  route("POST", "/api/auth/register", { maxBytes: 10_000 }, async ({ req, body }) => {
    if (!rateLimit(`register:${clientIp(req)}`, 10, 60 * 60 * 1000)) {
      throw new HttpError(429, "RATE_LIMITED", "TOO MANY ATTEMPTS. TRY AGAIN LATER.");
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const educationLevel = String(body.educationLevel ?? "");

    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      throw new HttpError(400, "BAD_EMAIL", "ENTER A VALID EMAIL ADDRESS.");
    }
    if (password.length < 8) {
      throw new HttpError(400, "BAD_PASSWORD", "PASSWORD MUST BE AT LEAST 8 CHARACTERS.");
    }
    if (password.length > 128) {
      throw new HttpError(400, "BAD_PASSWORD", "PASSWORD IS TOO LONG.");
    }
    if (!EDUCATION_LEVEL_IDS.includes(educationLevel)) {
      throw new HttpError(400, "BAD_LEVEL", "CHOOSE YOUR EDUCATION LEVEL.");
    }

    const taken = new HttpError(409, "EMAIL_TAKEN", "THAT EMAIL IS ALREADY REGISTERED.");
    if (await col("users").findOne({ email })) throw taken;

    try {
      await col("users").insertOne({
        _id: randomUUID(),
        email,
        passwordHash: await hashPassword(password),
        educationLevel,
        username: null,
        heroId: null,
        gold: 0,
        onboardingCompleted: false,
        createdAt: new Date(),
      });
    } catch (error) {
      if (error?.code === 11000) throw taken; // two sign-ups at the same moment
      throw error;
    }

    return { status: 201, body: { ok: true } };
  });

  route("POST", "/api/auth/login", { maxBytes: 10_000 }, async ({ req, body }) => {
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const limitKey = `login:${clientIp(req)}:${email}`;

    if (!rateLimit(limitKey, 8, 15 * 60 * 1000)) {
      throw new HttpError(429, "RATE_LIMITED", "TOO MANY ATTEMPTS. TRY AGAIN LATER.");
    }

    const user = email ? await col("users").findOne({ email }) : null;
    const valid = user ? await verifyPassword(password, user.passwordHash) : (await burnTime(password), false);
    if (!valid) throw new HttpError(401, "BAD_LOGIN", "INVALID EMAIL OR PASSWORD");

    clearRate(limitKey);
    const cookie = await startSession(req, user._id);

    // the character greets a player who has been away for 24 hours or more
    const previous = user.lastLoginAt ? new Date(user.lastLoginAt).getTime() : 0;
    const welcomeBack = Date.now() - previous >= DAY_MS;
    await col("users").updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

    return { body: { profile: { ...toProfile(user), welcomeBack } }, headers: { "Set-Cookie": cookie } };
  });

  route("POST", "/api/auth/logout", { maxBytes: 1000 }, async ({ req }) => {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (token) await col("sessions").deleteOne({ _id: tokenId(token) });
    return { body: { ok: true }, headers: { "Set-Cookie": clearedCookie(req) } };
  });

  route("GET", "/api/me", { auth: true }, async ({ user }) => ({ body: { profile: toProfile(user) } }));

  // Onboarding: the username, then the hero.
  route("PATCH", "/api/me", { auth: true, maxBytes: 10_000 }, async ({ user, body }) => {
    const changes = {};

    if (body.username !== undefined) {
      const username = String(body.username).trim().toLowerCase();
      if (!USERNAME_PATTERN.test(username)) {
        throw new HttpError(400, "BAD_USERNAME", "USE 3–16 CHARACTERS: LETTERS, NUMBERS, OR UNDERSCORES.");
      }
      changes.username = username;
    }

    if (body.heroId !== undefined) {
      const heroId = String(body.heroId);
      if (!HERO_PATTERN.test(heroId)) throw new HttpError(400, "BAD_HERO", "CHOOSE A CHARACTER.");
      changes.heroId = heroId;
      changes.onboardingCompleted = true;
    }

    if (Object.keys(changes).length === 0) return { body: { profile: toProfile(user) } };

    try {
      await col("users").updateOne({ _id: user._id }, { $set: changes });
    } catch (error) {
      if (error?.code === 11000) {
        throw new HttpError(409, "USERNAME_TAKEN", "THAT USERNAME IS ALREADY TAKEN.");
      }
      throw error;
    }

    return { body: { profile: toProfile({ ...user, ...changes }) } };
  });
}
