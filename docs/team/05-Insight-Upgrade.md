# Local insights upgrade — review before merging

Apply this change to work/full-integration (base implementation 985d0c81; the later 2b7660a README-only commit is compatible). No new dependencies, API schema changes, secrets, database, or automatic AI requests.

## Analysis
- Clarity score = round(100 × (confirmed + 0.5 × unclear) / all visible findings). Unchecked findings count as unclear, missing as zero. Baseline is the initial local review; the current score changes when findings change, including additional findings from optional assistance. It measures identified decision clarity, not completeness, approval or security.
- Before/after compares the untouched message to the actual committed brief, not a fabricated cleaned-up client request.
- Local extraction supports student records, attendance, grades, record exports and notifications. Student record scope triggers questions about fields, permissions, privacy and storage/retention. Partial policy statements remain open; privacy and access require human review.

## Clarifications
- Impact and priority use known dependencies, conflict flags and decision-specific local templates. Record-related questions sort ahead of otherwise unrelated questions; existing manual ordering persists.
- Example answer drafts are local templates. No model inference, automatic reply, approval or checklist mutation happens on selection. Replace placeholders and confirm only actual client replies.
- Contradiction check lists active explicit conflicts previously detected by the engine, with evidence references. It is not a comprehensive logical validator.
- Scope change check analyzes a separate pasted message against current findings and marks exact matching wording, possible additions/changes and unclear language. It does not modify the original, revisions, approvals or brief; no new message leaves the device.
- Definition of done proposes observable acceptance checks only for approved tasks. Explicitly selected checks appear in the copied brief as unverified, not as completed tasks or client commitments. Revocation or evidence changes invalidate selections.

The current design retains one in-memory review and its existing opt-in masked Gemma flow. No new data persistence or telemetry. Scope matching is rule-based and does not establish semantic equivalence. Use actual client confirmation and manual review.

## Test and attribution
ChatGPT assisted in implementing and testing this cross-module upgrade. Review changes with the module owners before pushing. Run typecheck, test, build and desktop/phone browser tests; verify the deployed Cloudflare/Vercel configuration with the team before publishing.
