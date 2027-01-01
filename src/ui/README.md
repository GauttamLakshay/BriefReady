# Carbon frontend integration

The application entry is the repository's existing `src/main.tsx`. Run `npm ci` with Node 24, then `npm run dev`. The original Carbon artwork is used for paper textures, the crane, branding and fixed lettering. Local copies of Inter and Source Serif 4 include their licenses in `fonts/`. Codex assisted with the frontend port, wiring and test code. Human review is pending.

## Available with analysis/arpan

1. Paste a website request or choose **Try an example**, then **Analyze request**. Both use Arpan's `prepare(original, revision)`.
2. Inspect the original and actual findings. Select a task or constraint to see the evidence. Select a question to see its status and copy it. The local list follows extraction order while review is unavailable.
3. Use **Settings → New review** to clear the tab. Refresh also removes all draft state.

## Review module handoff

The branch used for integration contains no review engine. No local result is treated as an approval. Final brief, checklist, saved answers, edits, reordering, payment comparison and assisted review require the review module.

After the team supplies `src/review/index.ts`, restart Vite or rebuild. The exact file glob in `session.ts` loads these named synchronous exports when present.

- `start(doc: Document, local: Suggestion[]): ReviewState`
- `reduce(state: ReviewState, event: ReviewEvent): ReviewState`
- `view(state: ReviewState): View`

All shared data types come from `src/contracts/index.ts`. The frontend uses the exported View for eligibility, order, history and copy text. Recheck the module against these signatures before release. The masked request path calls Arpan's existing `analyse(request, signal)` on explicit consent. It needs the same-origin Worker. Vite by itself does not host that endpoint.

## Verification boundary

Run `npm run typecheck`, `npm test`, `npm run build` and `npm run e2e`. Set CHROMIUM_PATH if using a system Chromium. Tests under `tests/e2e/ui` cover real extraction at the root URL. The separate fixture page passes the documented views to a test-only event recorder. It verifies the UI contract and intercepts Worker traffic. It does not validate Gaurav's reducer or hosted inference. Repeat the payment reversal in `docs/plan/examples/payment-change.json` with the real engine before release.
