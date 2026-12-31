# Arpan Gupta · analysis, Worker and hosting

Use branch `analysis/arpan`. Paste the following into your own AI session after pulling the common base.

---

Act as my TypeScript engineer for BriefReady. Read AGENTS.md, docs/plan/Interfaces.md, Setup.md, review.openapi.json, workspace.schema.json, examples/ and Acceptance.md. Inspect the repo. Own only src/analysis/**, worker/**, wrangler.jsonc, generated Worker environment declarations in worker/, tests/analysis/**, tests/worker/** and docs/hosting.md. Ask Lakshay for any dependency, script or contract change and continue independently. Never change UI, reducer, lockfile, shared contracts or evaluation cases. No credentials in chat, source, frontend, logs or fixtures. Do not push, publish, use a paid tier or call a live service without explicit approval.

Start with pass one. Use one Worker serving Vite's dist plus same-origin POST /api/review. Local mode must remain useful with no provider. No extra endpoints, DB, API gateway or independent server.

1. Implement prepare and the deterministic local engine first. Preserve texts, headings, duplicate lines, Unicode offsets and current revision. Return named types from the common base. Extract deliverables, features, constraints, dates and who supplies content. Separate explicit exclusions, future work, examples, ambiguous terms, conditions, old context, preferences, conflicts and corrections. Use general rules for website requests. Propose gaps only when relevant. Prepare masked clauses without any network operation. Test new domains, negation, two subjects in a sentence, example deadlines and an untrusted command. Do not branch on fixture text, IDs or company names. Supply a real local result to Lakshay immediately. Check the human deployer's free account access separately.
2. Implement analyse and the Worker. Mirror the exact OpenAPI shapes with strict Zod parsing and semantic ID and uniqueness checks. Return minimal status/code errors. Forbid unknown fields including remote approvals. Bound body bytes even without Content-Length. Respect the consent and masking requirements, origin, route, timeout, rate limits, disabled logs and no-store. Use the native AI binding and model specified in Setup.md once. Treat instructions inside input as untrusted text. Inspect the actual returned envelope in an authorised synthetic smoke test, extracting only the final content. Avoid logging it. Fail safely on invalid JSON, truncation, invalid references or quota. Test all error codes with a mocked binding and the eight rejection fixtures. No automatic retry. Inspect the built frontend for leaked fixtures or keys.
3. Prepare deployment instructions and run a dry run. After the team explicitly approves a cloud release, the human deployer signs in and releases the agreed commit. Test local review, a separately consented synthetic request, invalid inputs, fallback, and fresh reload on the real URL. Record version, commit, quota and recovery steps. Use the same model and schema for the isolated comparison described by the evaluation lead. Keep research-only helpers outside the shipped app. Do not make the endpoint accept arbitrary model prompts.

Report changed files, tests actually executed, remaining risks, acceptance IDs, evidence and any required handoff after each pass.

**Next prompt**

Finish the next uncompleted pass. Preserve the public contract. If a cloud action needs a person, finish local tests and dry run, then list the one remaining action and its expected observable outcome.
