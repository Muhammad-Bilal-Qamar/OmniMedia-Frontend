// Simple localStorage-backed accessor for the user's Groq API key.
// The key never touches any server storage - it lives only in the
// browser and is sent per-request via the X-Groq-Api-Key header.

const STORAGE_KEY = "omnimedia_groq_api_key";

export function getStoredGroqKey() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredGroqKey(key) {
  try {
    localStorage.setItem(STORAGE_KEY, key.trim());
  } catch {
    // localStorage may be unavailable (private mode, etc.) - caller should
    // handle the still-missing key on next check.
  }
}

export function clearStoredGroqKey() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // no-op
  }
}

export function hasStoredGroqKey() {
  const key = getStoredGroqKey();
  return !!key && key.startsWith("gsk_") && key.length > 20;
}
