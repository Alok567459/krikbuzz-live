# AI Integration — Krikbuzz Live

> **Status**: Implemented (Phases 6 & 7)
> **Last Updated**: 2026-12-23

---

## 1. Implemented AI Components

### A. Async AI Ball Commentary (`backend/src/services/ai.service.js`)
- **`generateBallCommentary(ball)`**: Generates one short commentary sentence strictly from the stored `Ball` record (`inningsNumber`, `overNumber`, `ballNumber`, `runsScored`, `extraRuns`, `extraType`, `isWicket`, `wicketType`, `isLegalDelivery`). Never invents player names or match totals.
- **`createAsyncBallCommentaryHandler()`**: Runs asynchronously **after** the ball transaction commits and `{ type: "ball", ... }` is broadcast, updates `Ball.commentary` in PostgreSQL, and broadcasts a separate `{ type: "commentary", ballId, matchId, seq, commentary }` WebSocket event.
- **Non-blocking & Fail-safe**: Simulator ticks and WebSocket ball delivery never wait for AI; provider timeouts (`3000ms`) or errors fall back to deterministic ball commentary without interrupting the live match.

### B. Grounded "Ask the Match" Q&A (`POST /api/matches/:id/ask`)
- **`computeMatchFacts(matchId)`**: Queries PostgreSQL (`Match`, `Innings`, `Ball`) to compute authoritative runs, wickets, overs, run rate, fours, sixes, and last-over runs.
- **`askMatchQuestion({ matchId, question })`**:
  - Rejects empty/oversized questions (`400`) and unknown matches (`404`).
  - Blocks prompt-injection patterns (`ignore previous instructions`, SQL keywords, env/secret probing).
  - Refuses player-level questions (e.g., *"Who is the top scorer?"*) with an explicit statement that individual player stats are unavailable in the database.
  - Passes only structured `MATCH_FACTS` and delimited `USER_QUESTION_START` / `USER_QUESTION_END` text to Gemini (`gemini-2.0-flash`, `3000ms` timeout), falling back to deterministic `answerFromFacts()` if Gemini is unconfigured or fails.

### C. Fan Chat Moderation (`backend/src/services/moderation.service.js`)
- Two-stage pipeline: local fast filter (`runLocalModeration`) + server-side Gemini moderation (`moderateChatMessage`, `3000ms` timeout, safe fallback). Rejects abusive/threatening/hateful messages with HTTP `422`.

---

## 2. Security & Anti-Hallucination Guarantees

- `GEMINI_API_KEY` stays strictly on the backend and is never exposed to React or logs.
- All match statistics are computed by PostgreSQL/backend queries—never calculated independently by the LLM.
- LLM output is treated as untrusted text and never executed as SQL or code.
