# Review interface · reference page 8

Use the original desktop and mobile concept in the proposal. This is a focused document workspace. The first useful action is pasting a request.

## Visual system

Use a slim ink header with the mint eight-ray mark and BriefReady wordmark. Put a discreet local or assisted mode label and a clearly labelled new review action at the other end. Warm-white paper, hairline dividers, generous spacing, a dark primary button and violet focus rings. Use Space Grotesk 700 for the title and DM Sans for body and controls. Local files and OFL licences are included. Body 16 px, labels 14 px, inputs at least 16 px. Use a 4/8/16/24/32 px spacing scale. Retain visible focus and adequate contrast. Limit decorative movement and respect reduced motion.

| Purpose | Values |
|---|---|
| Ink, secondary text, paper | #201A39 · #524E65 · #FAF9FD |
| Primary, tint, outline | #6041BE · #ECE6FF · #DBD6E7 |
| Confirmed | #236343 on #E3F4E9 with the word Confirmed |
| Unclear | #82510D on #FFF0D1 with the word Unclear |
| Missing | #943E4B on #FCE5E8 with the word Missing |

## Four moments

1. **Start.** Heading “What did the client ask for?” Label “Client request”. Give one paste field, count and a “Use an example” link that fills the field. Primary “Review request”. Helper “Your draft stays in this tab. Copy it before closing.” Secondary “Try AI assistance” opens only a redaction preview. Consent must remain separate from local review.
2. **Check.** Desktop above 900 px uses roughly 42% for the source and 58% for review, capped around 1160 px. Write the message once, preserving whitespace. Each Confirmed or Unclear label opens and focuses its original phrase or current reply. Highlight the relevant span and make return easy. Show Missing as an unanswered decision with no fabricated quote. Give an explicit way to select an existing phrase, correct a label or add a missed point. Separate suggestions and exclusions. Mark approved work and pending work distinctly.
3. **Clarify.** Show the top three eligible questions, active count, move arrows with accessible names, editable wording and “Record answer”. On a phone, show one question with position, next, previous, “View original request” and “Copy questions”. Prior answers remain accessible. “Replace answer” shows what changes before save. Nobody is messaged automatically.
4. **Handoff.** Show the live editable brief, To be confirmed section and confirmed-only checklist. Separate “Copy brief”, “Copy checklist” and “Copy questions”. Copy the latest version. Disable an empty action with a reason. For clipboard denial, reveal a labelled selectable plain-text field. Show a short live-region notice after a successful copy. Allow undoing approval.

## The three improvements

- Compare a basic form collecting an order and contact details with checkout that may require payment integration, payment state and failed-payment handling. Show concrete added work in a small comparison table. Do not invent hours, prices or confirmed scope.
- Render genuine miniature order previews. One shows an order summary with “Pay at pickup”. The second shows “Pay online”, a sample total and a payment action. Mark both “Preview only”. Use buttons outside the mockups to inspect details. Do not collect card information or link to a payment service. Stack or toggle the previews on narrow screens. Never make an illustrative control look like an active checkout.
- Ask about payment before a provider. When online payment is selected and no provider is known, ask for one. After pickup only, remove that question and the obsolete task. Announce the change and preserve focus. If the project has no ordering context, omit payment UI entirely.

## States to write and test

| State | Suggested wording or action |
|---|---|
| Empty | “Paste the client’s message or try the example.” |
| Too long | “This review accepts up to 6,000 characters. Shorten the request and try again.” Keep the text. |
| No clear requirement | “We couldn’t confirm a task yet. Select a phrase or add a question.” |
| Consent | “Only the preview below will go to Cloudflare Workers AI. Check it for private details first.” |
| Waiting | “Local review is ready. Checking for additional details…” Allow cancellation. |
| Unavailable | “AI assistance is unavailable. You can still review, edit and copy this draft.” |
| Edit after approval | “Wording changed. Check the source before approving again.” |
| Replacement | “Payment changed. We removed the gateway task. Online ordering stays approved.” Only show if true. |
| Clipboard denied | “Select the text below and copy it manually.” |
| Start again | “Starting a new review clears this draft. Copy anything you want to keep.” |

Verify with keyboard, touch, 360 px width, zoom, reduced motion and long unbroken strings. Provide real labels, sensible focus after dialogs, Esc to close, a visible skip to source or review, and announcements that do not steal focus.
