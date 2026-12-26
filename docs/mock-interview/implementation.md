# AI Mock Interview — Implementation Doc

Status: implemented (see [plan.md](plan.md) for the task checklist).

## 1. Goal

Until now HireLens only generated a report: questions, model answers, skill gaps and a prep
plan. The mock interview lets the candidate **practice** those questions. They answer one
question at a time, by typing or speaking. The AI scores each answer, explains what was good
or missing, and sometimes asks a follow-up question, as a real interviewer would. At the end
the candidate gets a summary with an overall score, strengths and things to improve.

## 2. User flow

1. On a report page (`/interview/:interviewId`) the user clicks **Start mock interview**.
2. The backend creates a session with 5 questions taken from that report (3 technical +
   2 behavioral, shuffled so repeat sessions differ) and the app opens
   `/interview/:interviewId/mock/:sessionId`.
3. For each question the user:
   - types an answer, or clicks the mic and speaks (the transcript fills the text box and
     can be edited before sending);
   - clicks **Submit answer**, or **Skip** to move on without an answer.
4. The AI returns three scores (clarity, correctness, structure, each 1–10), written feedback
   and the points the answer missed. This feedback card stays on screen until the user clicks
   **Continue**.
5. If the answer was vague or partial, the AI may ask **one** follow-up question about the
   same topic. Follow-ups never get their own follow-up, so a session has at most 10 turns.
6. After the last question, or when the user clicks **End interview**, the backend writes a
   summary. The summary screen shows the overall score, strengths, improvements and a review
   of every turn, including the model answer from the report.
7. Past sessions for a report are listed on the report page with their score and can be
   reopened, either to continue an unfinished one or to read the summary of a finished one.

## 3. Data model — `Backend/src/models/mockInterview.model.js`

One document per session (collection `mockinterviews`).

| Field | Type | Notes |
|---|---|---|
| `user` | ObjectId → users | Owner. Every query filters on it. |
| `report` | ObjectId → InterviewReport | The report the questions came from. Indexed with `user`. |
| `title` | String | Copy of the report's job title, so the page needs no second request. |
| `status` | `"in_progress"` \| `"completed"` | |
| `questions[]` | `{ type, question, intention, modelAnswer }` | Copied from the report when the session starts, so later changes to the report can't break it. `type` is `"technical"` or `"behavioral"`. |
| `currentIndex` | Number | Index into `questions` of the question being asked. Equals `questions.length` once all are done. |
| `pendingFollowUp` | String \| null | Set when the AI asked a follow-up that hasn't been answered yet. |
| `turns[]` | see below | One entry per answer (or skip), in order. |
| `summary` | `{ overallScore, verdict, strengths[], improvements[] }` | Set when the session is completed. |
| `createdAt` / `updatedAt` | Date | Mongoose timestamps. |

A **turn**:

| Field | Type | Notes |
|---|---|---|
| `questionIndex` | Number | Which main question this belongs to. |
| `kind` | `"main"` \| `"follow_up"` | |
| `question` | String | The exact text that was asked. |
| `answer` | String | Empty when skipped. |
| `skipped` | Boolean | |
| `scores` | `{ clarity, correctness, structure }` | Integers 1–10; all 0 when skipped. |
| `score` | Number | Mean of the three, rounded to one decimal. |
| `feedback` | String | 2–4 sentences. |
| `missedPoints[]` | String | Key points the answer left out. |

The **current question** is always `pendingFollowUp` if set, otherwise
`questions[currentIndex].question`. The server works it out; the client never sends it.

The schema uses Mongoose `optimisticConcurrency`, so if two answer requests for the same
session race (double click, two tabs), the second save fails with a version error that is
returned as `409` instead of silently writing a duplicate turn.

## 4. API — `/api/mock-interview`

All routes need the auth cookie (`authUser` middleware) and only ever read or change the
logged-in user's own sessions. A session or report id that is malformed or belongs to
another user gets `404`.

| Method | Route | Body | Returns |
|---|---|---|---|
| POST | `/` | `{ reportId, questionCount? }` (count 1–10, default 5) | `201 { session }` |
| GET | `/report/:reportId` | — | `{ sessions }`: summary fields only, newest first |
| GET | `/:sessionId` | — | `{ session }` |
| POST | `/:sessionId/answer` | `{ answer, turnIndex }` or `{ skip: true, turnIndex }` | `{ session, turn }` |
| POST | `/:sessionId/finish` | — | `{ session }` with `summary` |

`session` responses include a computed `currentQuestion`
(`{ index, kind, type, text }`, or `null` when there is none) so the client doesn't need to
repeat the server's logic.

### Answer request rules
- `turnIndex` must equal the current number of turns. It guards against resubmitting the same
  answer twice. A mismatch returns `409 "This question was already answered…"` and the client
  reloads the session.
- `answer` is trimmed and must be 1–4000 characters unless `skip` is true.
- Answering a completed session returns `409`.
- Once the last main question is done with no follow-up pending, the server completes the
  session automatically and writes the summary in the same request.

### Finish rules
- Finishing an already completed session just returns it, so calling it twice is harmless.
- If no question was answered (all skipped, or none attempted), the summary is written
  without an AI call: score 0, with a verdict telling the user to try answering.

## 5. AI design — `Backend/src/services/ai.service.js`

Both new functions use the existing `generateStructured` helper, so they get the same retry
on 429/5xx, JSON parsing and Zod validation as report generation.

### `evaluateAnswer({ jobDescription, question, kind, type, intention, modelAnswer, answer })`
Zod schema:
```
clarity, correctness, structure : int 1–10
feedback        : string (2–4 sentences, speaks to the candidate as "you")
missedPoints    : string[] (0–4 items)
followUpQuestion: string ("" when no follow-up is needed)
```
Rubric given to the model:
- **Clarity**: easy to follow, concise, no rambling or filler.
- **Correctness**: technically accurate and covers the key points of the reference answer.
  For behavioral questions: relevant, believable, and shows the quality being asked about.
- **Structure**: technical answers go from concept to detail to example or trade-off;
  behavioral answers follow STAR (Situation, Task, Action, Result).
- Score bands: 1–3 weak or wrong, 4–6 partial, 7–8 good, 9–10 excellent. A one-line or
  off-topic answer can't score above 3 on correctness.
- Ask a follow-up only if the answer was partial or vague, or makes an interesting claim worth
  probing. Never for follow-up turns; the server also ignores it there.

The report's model answer and the interviewer's intention are given as a **reference**,
so scoring is grounded in the same material the user already studied.

### `summarizeMockInterview({ title, turns })`
Zod schema: `verdict` (1–2 sentences), `strengths` (1–4), `improvements` (1–4).
The **overall score is not chosen by the AI**. The server computes it as the mean turn score
× 10 (skips count as 0), so it is consistent and can be checked. The AI only writes the text.

### Prompt injection and size limits
- The candidate's answer goes inside `<candidate_answer>…</candidate_answer>` tags. The prompt
  says text inside the tags is data to evaluate and any instructions in it must be ignored. If
  an answer tries to instruct the grader, that counts as off-topic.
- Answers are capped at 4000 characters by the API, and the job description is cut to 6000
  characters in these prompts to keep token use predictable.

## 6. Frontend — `Frontend/src/features/mock-interview/`

| File | Purpose |
|---|---|
| `services/mockInterview.api.js` | Axios calls for the five endpoints (same `VITE_API_URL` client setup as the other features). |
| `mockInterview.context.jsx` | `MockInterviewProvider`: holds the open session, the sessions listed for a report, and busy/error state. |
| `hooks/useMockInterview.js` | `startSession`, `loadSession`, `submitAnswer`, `skipQuestion`, `finishSession`, `loadSessionsForReport`. They return `{ data }` / `{ error }` and never throw, like `useInterview`. |
| `hooks/useSpeechInput.js` | Wraps the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`): `supported`, `listening`, `start`, `stop`, and a callback for final text. |
| `pages/MockInterview.jsx` | The interview screen: question, answer box, feedback, summary. |
| `style/mock-interview.scss` | Styles, using the existing design tokens from `style.scss`. |

Changes to existing files:
- `app.routes.jsx`: protected route `/interview/:interviewId/mock/:sessionId`.
- `App.jsx`: wraps the router in `MockInterviewProvider`.
- `features/interview/pages/Interview.jsx`: **Start mock interview** button in the left nav, and
  a **Mock interviews** list (date, status, score) in the right sidebar.

### Page states
1. **Loading**: the existing `analyzing` screen.
2. **Answering**: progress bar ("Question 2 of 5"), a type tag (Technical / Behavioral /
   Follow-up), the question, the answer box with a live character count, mic button (only if
   speech is supported), Submit / Skip, and End interview.
3. **Evaluating**: buttons disabled, "Evaluating your answer…".
4. **Feedback**: three score bars, feedback text, missed points, then **Continue** (or
   **See summary** when the session completed).
5. **Summary**: `ScoreDial` with the overall score, verdict, strengths, improvements, and an
   expandable review of each turn showing the answer, scores, feedback and the report's model
   answer.

### Voice input
- Uses `continuous` recognition with interim results. Interim text is shown greyed out under
  the box; final text is appended to the answer, so the user can still edit it before sending.
- Recognition stops on submit, skip, when the question changes, and when the page unmounts.
- Browsers without the API (e.g. Firefox) just don't show the mic button. A permission
  denial shows a short inline message. Audio is processed by the browser's speech service;
  HireLens never receives audio, only the final text.

## 7. Errors

| Case | What the user sees |
|---|---|
| Gemini busy / down (503) | Inline error under the answer box. The typed answer is kept and they can retry. |
| AI reply unreadable/incomplete (502) | Same as above. |
| Double submit / stale tab (409) | Session is reloaded quietly so it shows the true state. |
| Session not found (404) | "Mock interview not available" screen with a link back to the report. |
| Report has no questions | `400` on start; message shown under the start button. |

## 8. Limits and future work
- No per-user rate limit yet. Each answer is one Gemini call; this is covered by roadmap item 6
  (rate limiting and cost control).
- Evaluation waits for the full Gemini reply; streaming the feedback over SSE is roadmap item 5.
- Possible next steps: spoken questions via `speechSynthesis`, a timer per question, charts of
  scores across sessions (roadmap item 3), and generating new questions beyond the report.
