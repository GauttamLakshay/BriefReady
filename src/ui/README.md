# Carbon frontend integration

The existing React entry point mounts `App`, which passes Gaurav's review module to the session controller. The controller calls Arpan's `prepare(original, revision)` and passes the returned document and findings to `start`. User actions go through `reduce`. The UI reads `view` for approval eligibility, questions, evidence, history and all three copy actions. Drafts live in this tab until refresh or reset.

## Reproduce the payment change

1. Select **Use an example** and **Analyze request**. Approve the website and ordering tasks.
2. Select **Review questions**. Compare both checkout options. Viewing a preview makes no decision.
3. Enter “Please integrate a gateway for online card payments.” Select **Online** and confirm. In **Analysis**, approve the gateway, expand all questions and answer the provider question with “Use Stripe.”
4. Open **Project brief** and check the gateway on **Checklist**. Select **Edit**, open the client payment decision, then select **Record or replace reply**. Replace it with “Pay at pickup only.” and select **At pickup**.
5. The website and ordering stay approved. The gateway and provider leave the active brief. Switching back to online requires a fresh gateway approval. The provider question can accept a new reply while showing the earlier one as history.

## Assisted review

Local review works without a network connection after loading. The optional assistant sends a masked preview to the same-origin Worker only after approval. Editing the preview clears consent. Each revision gets at most one send. Vite alone does not serve the Worker. An offline HTML copy uses local review only.

## Verification

See the [root README](../../README.md) for commands. The connected browser tests run the app at the root URL on desktop and phone. The separate fixture page records UI events against example views. The Worker round-trip tests call the actual handler in process with simulated inference, rate limits and network transport. Hosted AI and account configuration require separate verification.

The Carbon artwork supplies the paper textures, crane, branding and fixed lettering. Local copies of Inter and Source Serif 4 include their licenses in `fonts/`. Codex assisted with the frontend port, integration, tests and documentation. Human review remains pending.
