# HireLens

HireLens is an AI-powered interview-preparation tool. A candidate pastes a target job
description and provides either a resume (PDF) or a short self-description; the app then
generates a personalized interview report — a resume/job match score, likely technical and
behavioral questions (each with the interviewer's intention and a model answer), identified
skill gaps, and a day-by-day preparation roadmap. It can also generate a tailored, ATS-friendly
resume as a downloadable PDF for the given job description. Candidates can then practice in an
**AI mock interview**: they answer the report's questions by typing or speaking, and get scores,
feedback and follow-up questions on each answer, plus a summary at the end.

**Live app:** [hirelens-v2.vercel.app](https://hirelens-v2.vercel.app) · Design docs and the
feature roadmap are in [`docs/`](docs/README.md).

## Demo

![HireLens demo: paste a job description, upload a resume, get the report, then practice in a mock interview](docs/assets/demo.gif)

| New analysis | Interview report |
|---|---|
| ![Job description and resume upload](docs/assets/screenshot-new-analysis.png) | ![Report with match score, questions and skill gaps](docs/assets/screenshot-report.png) |
| **Mock interview feedback** | **Mock interview summary** |
| ![Scores, feedback and points to add for one answer](docs/assets/screenshot-mock-feedback.png) | ![Overall score, strengths and things to work on](docs/assets/screenshot-mock-summary.png) |

The demo uses a made-up candidate. Want to try it yourself? Use
[`docs/assets/sample-resume.pdf`](docs/assets/sample-resume.pdf) with any backend job description.

## Repository layout

```
HireLens/
├── Backend/     Node.js / Express REST API, MongoDB, Google Gemini integration
├── Frontend/    React (Vite) single-page app
└── docs/        Roadmap, per-feature implementation docs, demo GIF, screenshots and a sample resume
```

Each half has its own `package.json` and runs as an independent process; there is no shared
tooling at the repo root.

## Tech stack

**Backend** — Node.js, Express 5, MongoDB via Mongoose, JWT auth stored in an HTTP cookie,
bcryptjs for password hashing, Multer for in-memory resume uploads, `pdf-parse` to extract
resume text, Google GenAI (`gemini-2.5-flash`) for report/resume generation, Puppeteer to
render generated HTML resumes to PDF, Pino for structured/redacted logging, Zod for AI response
schemas.

**Frontend** — React 19 with Vite, React Router v7 for routing, Axios for API calls, Sass for
styling. State is organized per feature using React Context + a matching custom hook
(`AuthProvider`/`useAuth`, `InterviewProvider`/`useInterview`).

## How it works

### Auth
- `POST /api/auth/register` and `POST /api/auth/login` create a JWT (`jsonwebtoken`, 1-day
  expiry) and set it as a cookie (`res.cookie("token", ...)`).
- `GET /api/auth/logout` clears the cookie and records the token in a `blacklistTokens`
  collection so it can't be replayed.
- `GET /api/auth/get-me` returns the current user; the frontend calls this once on load to
  restore a session.
- `authUser` middleware (`Backend/src/middlewares/auth.middleware.js`) verifies the cookie,
  rejects blacklisted tokens, and attaches the decoded payload to `req.user` for protected
  routes. The frontend's `Protected` component redirects to `/login` when no user is loaded.

### Interview report generation
- `POST /api/interview/` (protected, multipart) accepts a `resume` file plus `jobDescription`
  and/or `selfDescription`. The resume PDF is parsed to text (`pdf-parse`), and the combined
  input is sent to Gemini with a Zod-defined JSON schema
  (`Backend/src/services/ai.service.js`) covering match score, technical/behavioral questions,
  skill gaps, and a preparation plan. The result is persisted to MongoDB
  (`interviewReport.model.js`) alongside the raw inputs.
- `GET /api/interview/` lists the logged-in user's past reports (summary fields only).
- `GET /api/interview/report/:interviewId` fetches one full report, scoped to its owner.
- `GET /api/interview/resume/pdf/:interviewReportId` asks Gemini to produce a tailored resume
  as HTML, then renders it to a PDF with Puppeteer and streams it back as an attachment.

### Mock interview
- `POST /api/mock-interview/` starts a session from a report: 5 of its questions by default
  (about 60% technical, 40% behavioral, shuffled).
- `POST /api/mock-interview/:sessionId/answer` sends the answer to Gemini with a scoring rubric
  (clarity, correctness, structure, each 1–10) and the report's model answer as the reference.
  Gemini can ask one follow-up per question. The candidate's answer is fenced in tags so
  instructions inside it are ignored.
- The overall score is computed by the server from the turn scores, not chosen by the AI;
  Gemini only writes the verdict, strengths and improvements.
- Full design: [`docs/mock-interview/implementation.md`](docs/mock-interview/implementation.md).

### Free-tier cold starts
The backend runs on Render's free tier, which sleeps after about 15 minutes without traffic.
The first request after that can take up to a minute while the server starts.
- The frontend pings `GET /api/health` as soon as it loads (`Frontend/src/shared/apiClient.js`),
  so the server starts waking while the user is still on the login page.
- All API calls go through one shared Axios client that tracks requests
  (`Frontend/src/shared/serverStatus.js`). If a request has been waiting more than 4 seconds and
  the server hasn't answered anything in the last 14 minutes, a "Waking up the server…" notice
  appears at the bottom of the page and disappears as soon as the server answers. Once the
  server is known to be awake, slow AI requests (report generation takes about 30 seconds)
  don't trigger the notice.
- On a paid Render plan the server doesn't sleep, and the notice never appears.

### Frontend flow
- `/login`, `/register` — auth forms.
- `/` (protected) — `Home` page: paste a job description, upload a resume or type a
  self-description, and trigger report generation; also lists the user's past reports.
- `/interview/:interviewId` (protected) — `Interview` page: tabs for technical questions,
  behavioral questions, and the preparation roadmap, plus a sidebar with match score and skill
  gaps, a button to download the tailored resume PDF, a **Start mock interview** button and a
  list of past mock interviews.
- `/interview/:interviewId/mock/:sessionId` (protected) — `MockInterview` page: one question at
  a time, typed or spoken answers (browser Web Speech API, where supported), feedback after
  each answer, and a summary with the overall score and an answer-by-answer review.

## API summary

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Returns `{ "status": "ok" }`; used to wake the server and as a health check |
| POST | `/api/auth/register` | Public | Create a user (username, email, password) |
| POST | `/api/auth/login` | Public | Log in with email + password |
| GET | `/api/auth/logout` | Public | Clear session cookie, blacklist the token |
| GET | `/api/auth/get-me` | Private | Get the logged-in user's details |
| POST | `/api/interview/` | Private | Generate a new interview report (multipart: `resume`, `jobDescription`, `selfDescription`) |
| GET | `/api/interview/` | Private | List the user's interview reports |
| GET | `/api/interview/report/:interviewId` | Private | Get one full interview report |
| GET | `/api/interview/resume/pdf/:interviewReportId` | Private | Generate and download a tailored resume PDF |
| POST | `/api/mock-interview/` | Private | Start a mock interview (`reportId`, optional `questionCount` 1–10) |
| GET | `/api/mock-interview/report/:reportId` | Private | List mock interviews for a report |
| GET | `/api/mock-interview/:sessionId` | Private | Get one mock interview |
| POST | `/api/mock-interview/:sessionId/answer` | Private | Answer (`answer`, `turnIndex`) or skip (`skip: true`, `turnIndex`) the current question |
| POST | `/api/mock-interview/:sessionId/finish` | Private | End the mock interview and get its summary |

## Getting started

### Prerequisites
- Node.js (v18+ recommended)
- A MongoDB connection string (local instance or Atlas)
- A Google GenAI (Gemini) API key

### Backend

```bash
cd Backend
npm install
```

Create a `Backend/.env` with:

```
PORT=3000
MONGO_URI=<your MongoDB connection string>
JWT_SECRET=<a random secret>
GOOGLE_GENAI_API_KEY=<your Gemini API key>
```

Run it:

```bash
npm start
```

This starts the Express server (via `nodemon`) on `PORT` (default `3000`), connects to
MongoDB, and logs via Pino. On Render, set the service's health check path to `/api/health`.

### Frontend

```bash
cd Frontend
npm install
npm run dev
```

Vite serves the app on `http://localhost:5180` (fixed port, configured in `vite.config.js`).

The frontend reads the backend URL from `VITE_API_URL`. Create `Frontend/.env.local` with:

```
VITE_API_URL=http://localhost:3000
```

Use the port your backend runs on (`PORT` above). The backend's CORS config already allows
`http://localhost:5173` and `http://localhost:5180`.

`VITE_API_URL` is only used in development. A production build calls `/api/...` on its own
domain, and `Frontend/vercel.json` forwards those requests to the backend on Render
(`https://hirelens-6gdy.onrender.com`). This keeps the login cookie first-party: when the app
called `onrender.com` directly, browsers that block third-party cookies (Chrome incognito or
tracking protection, Safari, Brave) dropped the cookie and every request failed with
"Unauthorized, token not found". If the backend moves, update the URL in `vercel.json`.

Other frontend scripts: `npm run build` (production build), `npm run lint` (ESLint),
`npm run preview` (preview a production build).

## Security notes

- `Backend/.env` is git-ignored — don't commit real credentials there.
- Passwords are hashed with bcrypt before storage; JWTs and cookies are redacted from logs
  (`Backend/src/config/logger.js`).
- Uploaded resumes are limited to 3MB and kept in memory only for the duration of the request.
