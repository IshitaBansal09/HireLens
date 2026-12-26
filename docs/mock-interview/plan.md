# AI Mock Interview — Implementation Plan

Design details are in [implementation.md](implementation.md). Tasks are listed in the order
they are built; each is ticked when it lands.

## Phase 1 — Docs
- [x] Create `docs/` with an index (`docs/README.md`)
- [x] Move `FEATURE_ROADMAP.md` to `docs/roadmap.md`
- [x] Write the implementation doc and this plan

## Phase 2 — Backend
- [x] `models/mockInterview.model.js`: session, questions, turns, summary; optimistic concurrency
- [x] `services/ai.service.js`: `evaluateAnswer` and `summarizeMockInterview` with Zod schemas and prompt-injection-safe prompts
- [x] `controllers/mockInterview.controller.js`: start, get, list by report, answer, finish
- [x] `routes/mockInterview.routes.js`, mounted at `/api/mock-interview` in `app.js`
- [x] Map Mongoose `VersionError` to `409` in `error.middleware.js`

## Phase 3 — Frontend
- [x] `services/mockInterview.api.js`
- [x] `mockInterview.context.jsx` + `hooks/useMockInterview.js`
- [x] `hooks/useSpeechInput.js` (Web Speech API)
- [x] `pages/MockInterview.jsx`: answering, evaluating, feedback, summary states
- [x] `style/mock-interview.scss`
- [x] Route in `app.routes.jsx`, provider in `App.jsx`
- [x] Report page: Start button + past sessions list

## Phase 4 — Verify
- [x] Frontend `npm run build` passes; `npm run lint` has no new problems apart from the `react-refresh/only-export-components` rule on the context file, which the existing context files also break
- [x] Backend modules load without errors
- [x] End-to-end run through the API with live Gemini (start → answer → follow-up → skip → list → finish), 25 checks incl. ownership, 409s and a prompt-injection attempt. Run against an in-memory MongoDB because no local MongoDB was running; the test user and data are deleted afterwards
- [x] Clicked through the UI in Chrome against a local backend with seeded data: start, typed answer, follow-up, skips, summary, answer review, session list on the report page; no console errors. Voice input was not tested (needs a real microphone). Fixed: the summary dial said "% match", so `ScoreDial` now takes a `label`
- [x] Root `README.md` updated (docs link, new API routes and page)
