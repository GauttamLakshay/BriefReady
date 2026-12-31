# BriefReady • integration agreement v1

Use this as the common design for all three branches. It describes the proposed interfaces. Product code, executable tests, deployment and evidence belong inside the official build window. Keep these design documents outside the production bundle.

## 1. Contracts and ownership

| Boundary | Producer | Consumer | Agreement |
|---|---|---|---|
| Masked HTTPS request and response | Arpan | Arpan's browser adapter | [OpenAPI 3.1](review.openapi.json) and [request](examples/request.json) / [response](examples/response.json) |
| Local extraction | Arpan | Lakshay connects it to Gaurav | Document and a list of Suggestion, the same item structure as the successful HTTP response |
| Browser view and events | Gaurav | Lakshay | [JSON Schema](workspace.schema.json), [initial view](examples/first-view.json), [actions](examples/payment-change.json), [revised view](examples/revised-view.json) |
| Unexpected responses | Arpan to validate, Gaurav to guard state | Lakshay displays the outcome | [Eight negative examples](examples/rejections.json). Some are valid JSON yet refer to the wrong request. |

Use a single Git repository and a single Vite project. One package lock. Create the TypeScript interfaces in the opening session. All type imports come from `src/contracts/index.ts`. Use plain JSON-compatible data at boundaries. No framework objects, network code or duplicate enums in shared types. The two specifications describe the same Suggestion. Assert parity in tests. Runtime validation lives in the adapter. If a discrepancy appears, settle it with one contract change and one updated example before changing consumers.

### Named TypeScript exports to implement

These are interface descriptions, not a scaffold. The producer chooses internal structure. Keep the following names and call order so the three branches meet cleanly.

| Module | Public interface | Ownership |
|---|---|---|
| `src/contracts/index.ts` | Types `Document, Clause, Suggestion, Decision, Row, Reply, View, ReviewEvent, ReviewRequest, ReviewResponse, Failure, Prepared, AnalysisResult`. Rename schema Event to ReviewEvent in TypeScript. Avoid the DOM Document import by using a type alias locally. | Lakshay writes once with all three reviewing |
| `src/analysis/index.ts` | `prepare(original, revision) → Prepared`. Synchronous. `Prepared` is either `{ok:false, message}` or `{ok:true, doc, local:Suggestion[], masked:MaskedClause[] or null, maskNotice:string or null}`. Re-export MaskedClause from contracts. | Arpan |
| `src/analysis/index.ts` | `analyse(request, signal) → Promise<AnalysisResult>`. Request is exactly the approved masked preview. Success returns `{ok:true, data:ReviewResponse}`. Failure returns `{ok:false, code}` using AI_FAIL codes. Normalize fetch and parsing errors. No throws into React. | Arpan |
| `src/review/index.ts` | `start(doc, local) → ReviewState`, `reduce(state, event) → ReviewState`, `view(state) → View`. Pure and synchronous. Export opaque ReviewState here. Derive it in the UI via the return type of start. | Gaurav |
| `src/App.tsx` | Validate input with prepare. Start from local immediately. Dispatch typed events. Render view. Own preview, focus, consent, revision counter, cancel timer, copy feedback and reset. | Lakshay |

For a fresh clone, create Vite's local review with no remote AI by default. Playwright can intercept the HTTP path in an explicit test build. Keep sample objects and answer keys out of production. No branch depends on a team member's server or a separately installed backend.

## 2. Request lifecycle

1. **Paste and preserve.** Refuse blank or whitespace-only input. For this build cap a review at 6,000 Unicode code points. Show the limit before submission, keep the user's text if over it and never truncate silently. Accept a short real request. If too vague, surface a useful open decision and manual review. Keep one document in tab memory. Explain that refresh clears it. Confirm before replacing a non-empty draft.
2. **Number source units.** Preserve raw text exactly as received by the textarea. Split non-empty lines, retaining headings, then whole sentences within lines when safe. Keep commas, exclusions and their objects together. For each S1, S2, … store inclusive start and exclusive end in JavaScript UTF-16 offsets into original. Do not compute offsets on normalized text. Preserve blank spaces between spans, duplicates, bullets and punctuation. A heading has headingId null. Body clauses point to the applicable earlier heading. A single clause can back more than one decision. At the 300-row or reply limit, preserve the existing data and explain how to copy it before starting again. Never drop older evidence to fit. In the paired cases, each line corresponds to one S ID.
3. **Return useful local output now.** Arpan's local rules propose evidence-linked candidates and flag negation, vague words, examples, corrections, conditions, past work, preferences and contradictions. Gaurav checks status/role consistency, maps applicable gaps, ranks questions and produces the draft. Lakshay offers a manual route to select evidence and add or correct a point even if extraction returns nothing.
4. **Optional help.** Mask email, phone, private links, obvious tokens and personal identifiers as far as possible, preserving relevant dates and quantities. Send neither original nor offsets. Check masked heading text too. Show exactly what would leave the device, label Cloudflare Workers AI, warn masking may miss details, and let the reviewer redact more or decline. Keep IDs fixed. Never send replies, keys, approval flags or raw hidden fields. If safe masking or the size bound fails, remain local. Confirm only the current preview, consent off by default. Clear consent on any preview change.
5. **One call.** The browser mints an opaque random requestId, stores it with revision, starts an 8 s abort timer, dispatches AI_BEGIN and sends POST /api/review once for this original revision on the explicit button click. Disable repeat submits including double clicks. Do not send from React mount effects. The Worker validates input before a single, bounded, non-streaming model call. Use a shorter Worker timeout, for example 7 s. A timeout does not guarantee cancellation of provider-side compute. No automatic retries and no model calls when editing or replying.
6. **Check before merging.** The Worker accepts only the requested suggestions structure. The browser rechecks it. Reject the entire response on structure or membership failure. Echo IDs from the trusted request envelope. Local guards keep exclusions, examples and real conflicts in context. An ID match proves a quote exists, not that it supports a claim. If uncertain, demote to Unclear with a question. When local and remote disagree on an existing assertion, keep both phrases visible for review. A Missing placeholder may be replaced by a valid explicit finding. Never let new AI text delete an existing decision silently.
7. **Ignore obsolete work.** Apply AI_OK/AI_FAIL only while a matching requestId and revision are pending. A human edit, move, approval or answer during pending closes the pending slot and cancels fetch. Keep the human action and show local mode. A new source increments revision and creates a fresh state. No late result can reopen a closed slot. On timeout, invalid JSON, unknown IDs or quota failure, retain local review and show why. A second review after reset can work independently. Do not rely on a hidden retry or cache.
8. **Exit.** Derive copy text from the current view at the moment of copy. Clear tab state, prior selections, timers, replies and status on reset. No draft in URLs, analytics, browser storage, request logs or server database.

## 3. Semantics of a review

Use these stable keys where applicable. They are identifiers, not keywords that force features into a project. Allow new concrete feature keys, such as `feature.booking` and `feature.stock`, for arbitrary requests. Treat keys as inert strings using a Map or safe own-property lookup.

| Group | Keys | Rule |
|---|---|---|
| Requested work | website, ordering, pages, feature.*, platform | Extract only requested work. “Order online” is independent of online payment. |
| Client decisions | deadline, fulfilment, content.owner, acceptance, design, performance | Record facts as constraints when appropriate. Identify missing decisions only if they affect this request. |
| Payment | payment, payment.provider, payment.gateway | Method controls provider visibility and gateway eligibility. Gateway task requires evidence of a requested integration. |
| Context | Additional stable keys per deliverable, constraint or owner | Preserve all independent facts. One key for one decision, including conflicting statements about that decision. |

- **Confirmed** requires one or more valid current source IDs. Roles are task, constraint, excluded or later. Separate client-supplied assets from builder work. Never infer a current task from a future phase, a negative instruction, a historical feature or a skills list.
- **Unclear** links the disputed or vague text, including all sides of a conflict. Role open. Ask one precise question. Explicit corrections preserve prior evidence in history and identify which wording now controls.
- **Missing** has an empty sourceIds list, role open and a question. Never quote text for a decision the client omitted. The separate suggestions list is unapproved and excluded from all copied commitments.
- **Checklist** requires a human APPROVE event, a current Confirmed task, verified supporting IDs, no unresolved guard, valid dependencies and no pending review. The reducer checks this again, even if UI controls were bypassed. A constraint, exclusion, later item, preview or suggestion can never enter the checklist. No approval is granted by the model.
- **Brief** includes confirmed supported facts and only approved tasks. Mark open items “To be confirmed”. Group exclusions and later scope separately. Show confirmed but unapproved tasks to the reviewer as awaiting approval. Keep those tasks out of copied commitments. Editing a label revokes its approval and blocks commitment until a person rechecks against a selected quote. Editing alone cannot manufacture evidence. Unsupported additions stay out of the checklist. Semantic truth still needs human judgement.
- **Questions** include only active, unanswered decisions. Show the top three first with a way to view all, move any active question up or down and edit it. Copy in the visible order, with a clear count and an explicit way to copy the complete list. Avoid exposing internal flags or raw client text inside questions.

## 4. Local events and reversal

| Event | Required behaviour |
|---|---|
| AI_BEGIN, AI_OK, AI_FAIL | Apply the lifecycle above. Only local, pending, assisted or fallback modes. A dismissed or old request cannot win a race. |
| APPROVE, REVOKE | Key targets exactly one row. Repeating an action is harmless. Revocation removes the corresponding confirmed task from all outputs immediately. |
| EDIT, REVIEW | EDIT changes wording, sets needsCheck and clears approval. REVIEW is the human verification or manual-add action. Validate the Decision and show its actual sources. New or changed tasks still require a separate APPROVE. A user can mark a point Unclear or Missing. Unsupported text cannot be accepted as client evidence. |
| QUESTION_EDIT, MOVE | Edit a question or move one position. Preserve relative order for surviving manual overrides. Show the first three questions on screen and label the full copy action with its active count. Always filter closed or inactive children first. Never move a hidden question into eligibility. |
| ANSWER | Require a nonblank reply up to 1,200 code points copied from the client. Record against a key, allocate R1, R2, …, and preserve source wording. Set replaces to the currently active R ID for an explicit replacement, else null for a first answer. If an answer supersedes an original source instruction, ask the reviewer to confirm that change and preserve the original evidence. Reject stale or ambiguous replacements. Identical repeated saves are a no-op. Payment uses the explicit choice field, other keys use null. Ambiguous text stays open. The choice must agree with the recorded words. Save never implies approval. |
| Preview, highlight, copy, reset | First three are UI operations. No domain mutation. Reset discards the state. Replacement constructs a new Document. |

**Dependencies.** Start with an acyclic, domain-specific table in local JSON. Store current answer version and dependency versions on any approval. On a changed answer, walk the affected descendants with a visited set. Revoke approvals only for changed or no-longer-valid descendants. Deactivate obsolete work and answers in the view, retaining history separately. Recompute current provider eligibility, question order, checklist and copy text together. If online is selected again later, require fresh approval. Keep unrelated approvals intact. A stale answer must never revive an obsolete task.

**Priority.** Only eligible open questions enter the queue. Sort conflicts first, then the largest count of distinct downstream decisions unlocked, then nearest explicit applicable deadline, then source order. Use an explicit ISO date or an unambiguous parsed date for sorting, no made-up day for “soon”. Unspecified deadlines sort last. After deadline ties, use the first cited position for source order. Missing items have no cited position and sort last in that tie. Use fixed registry order for final ties. A manual reorder cannot override dependency eligibility. Compare the default order with message order during the pilot.

**Payment.** Offer payment only for an applicable request. Ask before selecting a processor. Online or both activates the provider question when the provider is unknown. Pickup only, no shop, or an open method suppresses it. A user who explicitly confirms a gateway requirement creates an unapproved payment.gateway task tied to payment and the reply. A payment preference by itself does not mandate that task. Do not let a checkout preview create work. Keep fulfilment separate when a payment answer alone does not settle it. In the example payment unlocks the provider decision. The remaining order is deadline, fulfilment and content.owner.

**Initial method.** Gaurav owns normalisation for payment terms. A confirmed payment clause can be present from the start. Resolve online, pickup, both or open from the cited words and guarded status, never from the topic key alone. A direct instruction to implement card payments supports a reviewable task. A bare reference to someone’s preferred payment provider does not. If the method and a replacement disagree, either save an explicitly confirmed replacement or keep the conflict open. A provider that is already specified stays out of the unanswered list.

**Second example.** “Build a clinic website. Let patients request an appointment. Only ask for their name and phone.” Approve the site and booking request. Separately record a client reply requiring email confirmation and ask how to obtain email under the stated restriction. Keep that conflict open. If the client replaces the reply with “Staff will call patients instead”, withdraw the email question and leave booking approved. No payment comparison belongs in this review. Use this as a general dependency test, not a literal string branch.

**General use.** For a brochure, clinic, portfolio or event request without purchases, start with relevant deliverables, constraints and acceptance criteria. No irrelevant checkout prompt. Handle genuinely unknown subjects through manual labels and clarification. The release evaluates website briefs, with multilingual and broader domains reserved for future testing.
