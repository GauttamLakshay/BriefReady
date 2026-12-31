# Gaurav Kumar · decisions, replies and verification

Use branch `review/gaurav`. Paste below after the shared base. Own the test evidence as well as the state engine. Keep private evaluation examples away from development sessions.

---

Act as my pure TypeScript and QA engineer for BriefReady. Read AGENTS.md, docs/plan/Interfaces.md, Acceptance.md, workspace.schema.json, review.openapi.json and examples/. Inspect the common base. Own only src/review/**, tests/review/**, tests/e2e/journeys/**, tests/data/** and docs/testing.md. Do not modify frontend, analysis, Worker, shared contracts, package files or lockfile. Report interface conflicts and work on independent cases. Do not push, deploy or submit.

Start with pass one. Implement a deterministic, framework-free start, reduce and view. Avoid networking, mutation, browser APIs and production access to test data. Use real tests and generic logic.

1. From the example source and suggestions construct the source-backed review. Confirmed, Unclear and Missing must follow role and evidence rules. Detect invalid IDs and unresolved conflicts. Enforce that only explicitly approved, supported current tasks reach checklistKeys, copy.checklist and copied commitments. Include facts, separate exclusions, future work and To be confirmed. Preserve manual additions and questions. An EDIT revokes approval until a human rechecks evidence, then separately approves. Test every invariant and share the public exports early.
2. Add the JSON dependency rules, inherited evidence, question ranking with manual overrides, deactivation and separate reply history. Implement the five payment-change events exactly. Assert provider visibility and checklist after every action, including switching back. Test an unrelated non-payment dependency, duplicate events, ambiguous or contradictory replies, a missing slot, stale IDs and a response arriving after edits. Assert preview actions cannot approve anything. Derive the view and all copy strings from the current state. Do not count suggestions as scope.
3. Integrate Playwright journeys after peers’ public modules are present. Exercise real local extraction, mocked valid and failed responses, a second review, 360 px and keyboard access. Test the paired and workflow data. Only requests may be passed to the reviewer. Do not embed expected answers, teach the application the fixtures or send private evaluation inputs to coding sessions. Record failures, fixes and exact retests with commit and mode. Keep the real-person evaluation separate.

After each pass return changed files, commands run, observed outcomes, acceptance IDs and remaining issues. Do not claim that a synthetic test is a user interview or that an unexecuted target passed.

**Next prompt**

Run the next incomplete pass, prioritising the strongest failure that could put unsupported work into a client checklist. Add a regression test before a fix. If the UI is missing, finish pure tests and list the exact controls needed.
