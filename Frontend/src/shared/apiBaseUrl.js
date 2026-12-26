// Where the frontend sends API requests.
//
// Production: the app calls its own domain (/api/...) and Frontend/vercel.json forwards those
// requests to the backend on Render. To the browser the login cookie then belongs to the site
// itself (first-party), so it is still sent when the browser blocks third-party cookies
// (Chrome incognito / tracking protection, Safari, Brave). Calling onrender.com directly made
// the cookie third-party, and those browsers answered every request with "token not found".
//
// Development: VITE_API_URL points at the local backend, e.g. http://localhost:3000.
export const API_BASE_URL = import.meta.env.DEV ? (import.meta.env.VITE_API_URL ?? "") : ""
