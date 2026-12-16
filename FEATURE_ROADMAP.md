# HireLens — Advanced Feature Roadmap

Proposed upgrades to take HireLens from a report generator to a full interview-prep platform.
Each feature builds on what already exists and comes with talking points for interviews.

---

## Product features (what users see)

### 1. AI mock interview mode
- **What it does:** The user answers the questions from their report, by typing or by voice
  (browser Web Speech API). Gemini scores each answer on clarity, correctness and STAR
  structure, then gives feedback and a follow-up question.
- **Why it matters:** Turns HireLens from a tool that generates a report into one people
  practice with. The biggest upgrade on this list.
- **Interview talking points:** Designing the scoring rubric, keeping conversation state
  across turns, prompt design.

### 2. Explainable ATS score using embeddings
- **What it does:** Replace the AI-given match score with one computed from embeddings:
  cosine similarity between resume sections and job requirements, plus keyword extraction.
  Show which requirements the resume covers and which it misses, highlighted.
- **Why it matters:** The score becomes explainable instead of a black box.
- **Interview talking points:** Embeddings, semantic search, explainable AI scores vs. an
  AI number you just have to trust.

### 3. Prep plan tracker and progress dashboard
- **What it does:** The day-by-day prep plan becomes a checklist. Charts show match score
  across reports, mock interview scores over time, and skill gaps closed.
- **Interview talking points:** Data modeling for progress over time, MongoDB aggregation
  pipelines.

### 4. Resume versions and side-by-side diff
- **What it does:** Save every tailored resume as a version and show a diff of what changed
  for each job.
- **Interview talking points:** Versioned documents, building a diff UI.

---

## Engineering features (what impresses interviewers most)

### 5. Background job queue for AI and PDF work (BullMQ + Redis)
- **Problem:** Gemini and Puppeteer calls are slow and keep the HTTP request waiting.
- **Fix:** Move that work into a background queue with retries and backoff. Send live
  progress to the user via Server-Sent Events (SSE), e.g. "Analyzing resume… Generating
  questions…".
- **Interview talking points:** Async architecture, failure handling, scaling.

### 6. Rate limiting, caching and AI cost control
- **Rate limiting:** Per-user request limits backed by Redis.
- **Caching:** Hash the inputs (resume + job description) and reuse an existing result
  instead of paying for an identical AI call.
- **Quotas:** Track daily usage per user.
- **Interview talking points:** "Cut duplicate AI calls by X%" — a concrete number.

### 7. Testing and CI/CD
- **Tests:** Jest + Supertest for the API, Playwright for end-to-end flows, mocked Gemini
  so tests are repeatable.
- **Pipeline:** Docker Compose to run backend, MongoDB and Redis locally; GitHub Actions
  running lint, tests and build on every pull request.
- **Why it matters:** Most intern projects have no tests, so this alone sets the project apart.

### 8. Stronger authentication
- **What it adds:** Google login, short-lived access tokens with rotating refresh tokens
  (replacing the current 1-day JWT + blacklist), Zod validation on every request.
- **Interview talking points:** Trade-offs between session-management approaches.

---

## Suggested order

| Priority | Feature | Reason |
|---|---|---|
| 1 | AI mock interview mode | Showcase feature |
| 2 | Background job queue + SSE | Engineering depth |
| 3 | Testing and CI/CD | Professional practice |
| 4 | Explainable ATS score | Applied AI |
| 5 | Rate limiting, caching, cost control | If time allows |
| 6 | Prep plan tracker and dashboard | If time allows |
| 7 | Stronger authentication | If time allows |
| 8 | Resume versions and diff | If time allows |

## Example resume line

> Built an AI interview platform with real-time mock interviews, an explainable
> embedding-based ATS score, Redis/BullMQ async processing with SSE progress, and a
> CI-tested, Dockerized deployment.

---

## Review notes

_Add comments, questions or changes here._
