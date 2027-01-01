# BriefReady

Team cyberpunks · MeetAndHack final round

WORKING LINK - https://brief-ready-one-phi.vercel.app/

**Integrated release candidate.** Turn a website request into a project brief, checklist and open questions. The Carbon interface connects local extraction to the review engine. Inspect evidence, approve supported tasks and record or replace client replies. [Walk through a payment change](src/ui/README.md).

## Get started

Install Node 24 and Git. Accept your GitHub invitation, then run these commands once.

```sh
git clone --branch work/full-integration https://github.com/GauttamLakshay/BriefReady.git BriefReady-Final
cd BriefReady-Final
npm ci
npm run dev
```

Open the URL shown in the terminal. Local review needs no credentials. Copy your work before refreshing or starting a new review. Both clear the draft.

## Run with optional Gemma assistance

From the cloned folder, stop Vite and run the following with Node 24. If needed, sign in to your own Cloudflare account with `npx wrangler login` first. Check Workers AI access and available quota.

```sh
npm run build
npx wrangler dev
```

Open the URL printed by Wrangler (usually http://127.0.0.1:8787). Analyze a synthetic request, select **Try AI assistance**, inspect the masked preview, and approve it before sending. Live requests use Cloudflare quota. Look for **Assisted review** or a fallback message. Approve supported tasks in Scope to populate **Project brief → Checklist**.

## Pick your branch

Stay on `work/full-integration` to run the integrated app. Contributors working separately can switch to their assigned branches.

| Owner | Command | Assignment |
|---|---|---|
| Lakshay Gautam | `git switch ui/lakshay` | [Interface and app wiring](docs/team/01-Lakshay.md) |
| Arpan Gupta | `git switch analysis/arpan` | [Extraction, AI, Worker and hosting](docs/team/02-Arpan.md) |
| Gaurav Kumar | `git switch review/gaurav` | [Decisions, replies and QA](docs/team/03-Gaurav.md) |

Open pull requests into main. Keep each change small. [Integration checklist](docs/team/04-Integrate.md) · [Feature checklist](docs/plan/Acceptance.md) · [Shared interfaces](docs/plan/Interfaces.md) · [Deployment plan](docs/plan/Setup.md)

## Verify

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Where Chromium is already installed, set CHROMIUM_PATH to its executable instead of downloading a browser. Browser checks cover desktop and 360 px phone layouts, including actual approvals, reply replacement, payment changes and copied outputs.

## Release status

Run the checks above with Node 24. The additional school-records tests use simulated Cloudflare bindings and exercise the real review engine. This branch is for local review. Vite serves the frontend. Optional AI requires the same-origin Cloudflare Worker at `/api/review`. The Worker tests use simulated platform bindings. There is no verified hosted URL or live inference result. Deployment and human review are pending.

## Team notes

The submitted scope is one editable review per tab. Local review must work without AI. Only a human can approve a supported current task. New answers must preserve unrelated approvals. Never send real client data to a coding assistant or commit private records.

ChatGPT assisted with prior planning, synthetic examples, this starter code, shared validation, tests and documentation. Record further AI assistance, human review, third-party dependencies and actual contributions in each pull request. Update this README with verified results, deployment details and outstanding limitations before submission.


