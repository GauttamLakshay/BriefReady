# Analysis and hosting handoff

Branch `analysis/arpan` targets the supplied team archive at `30196d8a9f634535dafbfcf2dadf559442fda265`. The archive contains the starter interface. The analysis module, Worker and tests use the team's existing contracts, configuration and lockfile.

## Connect the app

- Lakshay calls `prepare(original, revision)` from `src/analysis`. It preserves the document and returns local findings and a masked preview without a network request. Show the error message on invalid input. When the preview is null, keep local review available.
- Gaurav passes the document and local suggestions to the review state. Resolve source IDs against the original UTF-16 spans. Keep conflicts, exclusions and later work separate from current tasks. Check the evidence and obtain human approval before copying a decision.
- Before optional assistance, show the masking warning and every masked clause. Allow manual redaction, preserve the IDs and ask for explicit consent to that exact preview. Automatic masking can miss sensitive details. Keep originals, offsets, replies, approvals and any redaction map in memory in the tab.
- Call `analyse(request, signal)` once for the approved revision. The client blocks concurrent duplicate sends. The UI must prevent a second completed send for the same revision and invalidate consent on edits. Abort on reset or revision change, discard stale responses and preserve local findings on failure. A reset must clear the draft.

For the synthetic sample “I need a bakery website where people can order online. Can we launch soon?” the local test confirms the website and ordering from S1. The deadline is unclear from S2. Content ownership, payment and fulfilment are missing and carry no quote.

## Worker

One Worker serves Vite's `dist` and handles same-origin `POST /api/review`. It checks JSON, consent, the 40 KiB limit even without a length header, clause and heading IDs, and detectable unmasked identifiers. All API responses use `no-store`. There is no database or application logging of bodies or results. Cloudflare processes submitted masked clauses and may retain operational metadata.

The two approximate limits are 12 requests per minute per anonymous client key and 60 per minute for the route at each location. The optional tab key is a hint. Neither consent nor this key authenticates a user. Missing bindings disable assistance. Check actual account quota before any live run.

The native AI binding makes at most one non-streaming call to `@cf/google/gemma-4-26b-a4b-it` with a 2,048-token output cap. The Worker accepts only final JSON from a single completed choice. It builds the request ID and revision envelope itself. Both sides validate the result against the shared schemas and submitted evidence. Invalid output returns 502. The Worker times out at seven seconds and the browser at eight. A timeout may leave provider work in progress. There are no automatic retries.

## Verification

Use Node 24 and the committed lockfile. Run `npm ci` and `npm run dev` for the local Vite preview. The starter page alone does not invoke the engine. For a release candidate run the following from the repository root with Chromium available to Playwright.

```sh
npm run typecheck
npm test
npm run build
npx wrangler deploy --dry-run
npm run e2e
```

Regenerate `worker/env.d.ts` with `npx wrangler types worker/env.d.ts` if the Worker configuration changes. Check the resulting diff. Keep fixtures out of production imports.

### Local evidence and remaining acceptance checks

- The supplied ZIP with the earlier analysis files and this update installed 153 locked packages with Node 24.24.0 and npm 11.21.3. Type checking and the Vite production build passed. A targeted scan of the starter assets found no known fixture markers or common token patterns. Repeat the scan after integration.
- F02, F03 and F04 have local coverage. The ten Vitest files passed all 153 tests including the shared contracts. Tests for the 24 public examples check the focused decision, role, source IDs and exact quotes. They do not measure overall accuracy. Review unusual wording, complex negation and ambiguous dates manually. The UI still needs to highlight the right occurrence.
- F10 and F11 have local and mocked coverage, including the eight rejection examples, bad evidence, all documented HTTP failures, duplicate submissions in flight and cancellation. The validator can reject useful model suggestions when local rules cannot corroborate a commitment. The user must still check the meaning of each suggestion.
- The Wrangler dry run packaged the Worker with AI, both rate limiters and static assets. Both Chromium starter checks passed at desktop and phone widths. The checks cover sample input, local operation and refresh. Test the complete review, redaction, approval and reset workflow after UI and reducer integration.
- B02. The developer confirmed Workers Free was active, Wrangler authenticated and Workers AI was available. Check remaining Neurons before release.
- F15. A local Wrangler session with the remote Gemma binding and local rate limiters returned 502 on the synthetic bakery example. A diagnostic identified an invalid suggestion status. After the prompt specified exact status and role values, one live diagnostic request returned HTTP 200 and passed the Worker’s schema and evidence checks. This verifies one response through the local Worker. Content accuracy, the integrated UI and the hosted URL still require separate review.
- Q05. The supplied ZIP was the local baseline. Repeat checks on a clean clone of the approved integrated commit. Deployment, recording the public URL and version, and hosted smoke tests are pending.

## Release and recovery

1. Get team approval for the exact integrated commit. In a clean clone, repeat installation, start, build, tests and dry run. On the deployer's own device use `npx wrangler login` and `npx wrangler whoami`. Verify Workers Free, available Neurons, model access, the Worker name, date, distinct namespace IDs and workers.dev access. Keep credentials private and stay on the free plan.
2. After approval, record the previous working version and run `npx wrangler deploy`. Record the commit, release time, version ID, actual URL and remaining quota.
3. Open the URL signed out and test local review first. With separate consent for a synthetic example, check that the network shows one masked POST without original text or offsets. Verify the actual provider envelope and stop reason without logging content. Confirm usable results, validation errors, fallback and a clean reload. Record failures honestly. Keep evaluation helpers outside the app.
4. On regression run `npx wrangler rollback`, select the last verified version and repeat the signed-out checks. If assistance is unavailable, disclose it and retain local review. Follow the team's [release checklist](delivery/Final.md).

ChatGPT assisted with the analysis and Worker implementation, tests and verification against the supplied archive. The team reviews the changes and controls integration and release.
