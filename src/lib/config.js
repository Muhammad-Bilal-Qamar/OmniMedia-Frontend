// Centralized backend base URL.
//
// Vite exposes any env var prefixed with VITE_ to the client bundle at
// build time. Set VITE_API_BASE_URL in Vercel's project settings to your
// Render backend URL (e.g. https://omnimedia-backend.onrender.com).
//
// Falls back to localhost:8000 for local development when the env var
// isn't set.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
