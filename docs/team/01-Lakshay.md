# Lakshay Gautam · team lead and frontend

Use branch `ui/lakshay`. Paste below after the shared base. Keep [the UI notes](../plan/Interface-design.md) open.

---

Act as my frontend engineer for BriefReady. Read AGENTS.md, docs/plan/Interfaces.md, Interface-design.md, Acceptance.md, Setup.md, the two schemas and six examples. Inspect the branch before editing. I own src/App.tsx, src/main.tsx, src/ui/**, CSS, local font assets, index.html, ui-specific tests, tests/e2e/ui/**, the app wiring, README and final integration. Do not modify src/analysis, src/review, worker, shared types, configs, dependencies or lockfile in this pass. If a shared change is needed, describe the smallest change and work on an independent item. Do not push, publish, merge or submit.

Work in three passes. Start with pass one. Use named exports and the View, ReviewEvent and Prepared contracts. Keep business logic in Gaurav’s review module. No hardcoded bakery results or sample-only success path. Render plain text safely.

1. Build an original, restrained responsive React UI around the checked-in first-view and revised-view examples in a test harness. One textarea, optional sample, clear local review CTA and masked AI opt-in. Desktop shows source and review, mobile shows one question at a time with original text one tap away. Include all three status labels, quote focus and history, separate suggestions, manual corrections, task approval and revocation, editable brief, reordering, record/replace reply and three independent copy actions. Use a beginner-friendly empty state. The sample fills the input only. Production waits for real exports. Cover invalid input and denied clipboard.
2. Once peers’ exports are present, connect prepare → start → view, dispatch via reduce and wire analyse only on explicit consent. Read exact approved masked payload before sending. No calls on mount. Cancel after eight seconds, on reset or when the user edits while waiting. Ensure edits survive. Build the two scope comparisons and visual payment previews using real accessible controls. Previews remain UI-only. Actual answers require a separate save action.
3. Test keyboard-only, 360 px, desktop, empty and bad data, two consecutive runs, concurrent actions, repeated copy and a full payment reversal. Verify the provider question vanishes and no stale task is copied. Remove fixture dependencies from shipping code. Supply screenshots of actual behaviour with synthetic requests only. Mark anything incomplete.

After each pass run relevant tests, typecheck and build. Return changed files, pass/fail counts, acceptance IDs covered, outstanding integration needs, and the next smallest task. Never invent results or credit.

**Next prompt**

Run the next incomplete pass within my ownership. Review the current diff and shared baseline first. If another module is absent, finish its consumer tests with the agreed fixtures and report the exact import needed.
