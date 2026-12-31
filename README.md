# BriefReady

Team cyberpunks · MeetAndHack final round

**Shared starting point.** The React preview accepts a sample or a pasted request in tab memory. Shared types and validation cover the optional review API. Extraction, decision logic, full UI and deployment are still to be implemented.

## Get started

Install Node 24 and Git. Accept your GitHub invitation, then run these commands once.

```sh
git clone https://github.com/GauttamLakshay/BriefReady.git
cd BriefReady
npm ci
npm run dev
```

Open the URL shown in the terminal. The preview needs no credentials. Refresh clears the input.

## Pick your branch

Switch before editing. In a fresh clone use the command below for your role. Ask your coding assistant to read AGENTS.md and your linked assignment, then implement the first pass only.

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

Where Chromium is already installed, set CHROMIUM_PATH to its executable instead of downloading a browser. Browser checks cover the starting screen at desktop and phone widths. Contract fixtures describe expected data. They do not demonstrate an implemented review.

## Team notes

The submitted scope is one editable review per tab. Local review must work without AI. Only a human can approve a supported current task. New answers must preserve unrelated approvals. Never send real client data to a coding assistant or commit private records.

ChatGPT assisted with prior planning, synthetic examples, this starter code, shared validation, tests and documentation. Record further AI assistance, human review, third-party dependencies and actual contributions in each pull request. Update this README with verified results, deployment details and outstanding limitations before submission.
