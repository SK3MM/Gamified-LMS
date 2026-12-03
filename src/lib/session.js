import { api, ApiError } from "./api";
import { resetTopics } from "./topics";

// ---------------------------------------------------------------------------
// SESSION — who is signed in. The server keeps the session in an httpOnly
// cookie; these are the only calls the pages need.
//
//   profile: { id, email, username, heroId, gold, educationLevel,
//              onboardingCompleted }
// ---------------------------------------------------------------------------

// -> profile, or null when nobody is signed in. Other errors are thrown.
export async function getProfile() {
  try {
    const { profile } = await api("/me");
    return profile;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export async function updateProfile(changes) {
  const { profile } = await api("/me", { method: "PATCH", body: changes });
  return profile;
}

export async function register({ email, password, educationLevel }) {
  await api("/auth/register", { method: "POST", body: { email, password, educationLevel } });
}

export async function login(email, password) {
  resetTopics(); // never show the last player's lessons
  const { profile } = await api("/auth/login", { method: "POST", body: { email, password } });
  return profile;
}

export async function logout() {
  try {
    await api("/auth/logout", { method: "POST" });
  } finally {
    resetTopics();
  }
}
