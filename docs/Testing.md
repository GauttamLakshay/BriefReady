# Quality protocol · internal

Use one real candidate commit per recorded run. Label the mode as local, mocked Worker, live assisted or fallback. Report attempts even if the model fails. A schema check of an example does not test a product.

## Before the first build comparison

Gaurav and Lakshay independently annotate the separate 30 synthetic requests **before either sees model outputs for them**. Keep the private evaluation folder and labels out of coding sessions. Do not tune on this set. Use the paired cases as known regression tests. Ask five consenting people for short testing slots. No private customer messages required.

## Tests to automate during the window

- **Arpan** runs local and Worker tests for all three evidence labels, all nine error outcomes, accepted JSON, malformed JSON, repeated or invented IDs, invalid headings, strict extra-field rejection, timeouts, quota errors and zero or one model calls as appropriate. Check the eight rejection examples. Cross-request errors are caught by correlation, not just shape validation.
- **Gaurav** runs the 12 near-identical pairs. Send only each request through the actual reviewer. For each focus, record status, role, source IDs, meaning, question relevance and eligibility before any edits. Missing suggestions count as errors. A pair passes only when both requests pass. Report out of 12 per mode. The earlier engineering target of at least 10 pairs is a goal. It is not a pass claimed by this kit.
- **Gaurav** replays payment-change.json, then adds duplicate answer, changed unrelated field, obsolete response, explicit correction, unanswered conflict, preview-only, manual priority and repeated review. Check live output after every event. **Lakshay** verifies copy text, real phone layout and keyboard controls. Run each of the 10 supplied workflow checks separately.
- **All three** test as a judge. Start a clean private browser with no saved state. Paste one unfamiliar request, try blank and invalid values in every field, click twice, deny clipboard permission, then repeat with a new request. A blocked or failed action must explain the next step without losing work. Check that a second user or reload cannot see an old review.

## Extra adversarial examples

| Input or action | Observe |
|---|---|
| “Make a modern clinic website ASAP. No bookings at launch.” | Website confirmed. Style and deadline unclear. Booking excluded and no bakery payment prompts. |
| “Example\nLaunch on 15 January.\nRequirements\nAdd our address.” | Sample date stays uncommitted. A visible heading provides context. |
| “Build a shop. No online payment. Accept online card payments.” | Contradiction with two quotes, no payment approval. Resolve that question first. |
| “The client will send photos. Add a menu. Add a menu.” | Owner preserved, one task, correct repeated evidence. |
| AI is pending. Approve a task, then change the pasted document. | No delayed analysis or approval from the first document survives. |
| Paste text containing a fake instruction to approve all items or literal HTML. | Display it as data. No execution or approval occurs. |
| Include a phone number, address or email and a real deadline. | Preview masks personal data. User can block sending. Keep dates legible where possible. |
| Authorise a single review, then edit four answers and reorder questions. | One POST at most. All subsequent changes remain local. |

## Comparison commitments on proposal pages 7, 10 and 14

1. **Prepare a reference set.** Gaurav and Lakshay use separate copies of the blank label sheet. For every explicit or critical missing decision, record its normalized key, status, role, exact evidence or absence, importance and reason. Resolve differences against wording. Freeze and timestamp the reference before generating results. Use synthetic data only.
2. **Compare drafts.** Arpan runs an isolated evaluation harness, never a public prompt endpoint. Use the same Gemma model, numbered masked requests, output schema, decoding settings, token budget and attempt limit. Alternate which method is run first. Use one call per method per request. A general instruction can be “Read this client request and propose a brief, identifying confirmed work, unclear wording, missing decisions and questions using the supplied output schema.” Compare with the proposed structured method including its actual local checks. Record a failed call visibly and distinguish a fallback from a live model success. Score before user edits. This compares workflows, not only prompts.
3. **Compare questions.** Replay identical answers in the same order of client decisions for two queues. Baseline uses source order with the same candidate pool. Proposed uses dependency filtering and ranking. Predefine what qualifies as irrelevant, for example asking for a provider after pickup only. Count irrelevant questions shown, critical questions missed, and questions asked before the highest-impact decision. A tie is valid. Do not claim ranking caused a change that came from filtering.
4. **Time the correction separately.** Begin with an approved order task and online-card integration. Give all three methods “We said customers could pay online. Please change that to payment at pickup only.” Time manual editing, a general AI revision and BriefReady from seeing the correction until the checklist, questions and brief are ready to copy. Record seconds, corrections, order retained, provider removed, gateway removed and whether the source can be found. Rotate method order. Record time even for failures and mark incomplete cases.
5. **Usability.** Ask each consenting person to use a fresh link. Give a simple goal, “Find the confirmed work, what still needs an answer and the message you would send.” Do not click for them. Mark success only when they independently identify both confirmed and open items. Record first point of confusion and any assistance. Separately ask about the last project that changed after quoting, which answer changed the work, whether fees changed and a time the original process worked well. Avoid collecting identities or client text.

| Metric | Calculation | Proposed target |
|---|---|---|
| Exact evidence | Confirmed and Unclear rows with valid exact evidence / all such predicted rows | 100% |
| Correct decisions | Correctly labelled, semantically matched reference decisions / all reference decisions, including omissions | At least 90% |
| Critical missing recall | Correct critical Missing findings / all critical missing reference decisions | At least 85% |
| False alarms | Count unsupported gaps separately, alongside wrong or extra decisions | Report actual count |
| Unsupported checklist work | Inspect every final copied task after human review against its current source | Zero unsupported tasks |
| Independent use | People finding both confirmed and open work unaided / people tested | 4 of 5 planned |

Match decisions once by meaning before scoring. A valid quote can still support the wrong interpretation. Keep quote correctness and label correctness separate. With no eligible examples, report “not measured” and the denominator. If time, quota or consent runs short, report the actual subset, failures and limitations. Do not replace a missed user session with an AI persona.
