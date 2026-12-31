# BriefReady team rules

- Read README.md and docs/plan/Interfaces.md first. Follow only the assignment for your branch in docs/team/. Do not create a new application or repeat bootstrap. Ask the team lead before editing shared types, dependencies or root config.
- ui/lakshay owns src/App.tsx, src/main.tsx, src/ui/, styles, tests/ui and tests/e2e/ui. analysis/arpan owns src/analysis/, worker/, wrangler.jsonc, tests/analysis and tests/worker. review/gaurav owns src/review/, tests/review, tests/data and tests/e2e/journeys.
- The existing validation in src/contracts/index.ts is shared. Import it. Never allow model-supplied approvals. Use the same-origin POST /api/review only for opt-in masked text. Keep drafts in memory. No real content in logs, URLs, fixtures or analytics.
- Keep the fixtures in docs/plan/examples and tests/data out of production imports. No answer-key lookups, test-specific behavior, hidden retries or fabricated feedback.
- Run npm run typecheck, npm test and npm run build. Run npm run e2e for UI or journey changes. Keep the smoke test meaningful as the UI changes.
- Report real test results and remaining gaps. Never commit secrets. Human review before deployment, submission or merging. Track meaningful AI contributions.
