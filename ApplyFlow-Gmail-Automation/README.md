# ApplyFlow — Gmail Job Application Automation

> **Turn recruiter emails into a controlled, auditable application pipeline.**
>
> A local-first working-source prototype by Vamshi Krishna Macha · December 2026 · Client demonstrations and custom integration inquiries welcome.

![Prototype](https://img.shields.io/badge/Status-Prototype-147d73)
![Node](https://img.shields.io/badge/Node.js-22%2B-339933)
![Gmail](https://img.shields.io/badge/Gmail-OAuth%202.0-EA4335)
![Safety](https://img.shields.io/badge/Default-Demo%20mode-2563eb)

![ApplyFlow dashboard concept](docs/dashboard.svg)

*Illustrative dashboard using the synthetic demo records; not a live customer screenshot.*

## 01 / The business problem

Job seekers receive recruiting messages in fragmented inboxes. Manually searching, comparing requirements, rewriting application emails, attaching resumes and checking duplicates costs time. ApplyFlow turns those tasks into a repeatable workflow with an explicit trust boundary. It is designed for individual job seekers and as a starting point for custom career services.

## 02 / How it works

```mermaid
flowchart LR
  A[Gmail label: ApplyFlow] --> B[OAuth and message ingestion]
  B --> C[Role and skill matching]
  C --> D{Eligible and trusted?}
  D -->|No| E[Blocked or review]
  D -->|Yes| F[Grounded application draft]
  F --> G{Auto enabled?}
  G -->|No| H[Candidate confirms]
  G -->|Yes| I[Delivery guard]
  H --> I
  I --> J[Gmail send + PDF resume]
  J --> K[Local application ledger]
```

| Capability | Implementation |
|---|---|
| Inbox ingestion | Gmail API, explicitly selected label, latest 7 days, up to 50 messages per scan |
| Matching | Configurable role phrases and fraction of candidate skills mentioned, not ATS probability |
| Drafting | Deterministic template using only declared, matched skills |
| Automation | Scan every 10 minutes while live server runs; optional auto-send to trusted contacts |
| Review | Browser dashboard with match evidence, draft preview and explicit approval |
| Delivery | Gmail API MIME email with local PDF attachment |
| Guardrails | Explicit reply invitation, trusted recipient list, no-reply/scam filters, duplicate thread/subject protection, sender cooldown and daily cap |
| State | Local JSON ledger; uncertain delivery is reserved before sending and never automatically retried |
| Demo | Five fictional messages; no Google login, real email or PDF required |

## 03 / Start the demo (Windows, macOS or Linux)

Install Node.js 22 or newer and Git. No npm packages or API keys are required.

```bash
git clone https://github.com/VamshiKrishnaMacha/portfolio-2026.git
cd portfolio-2026/ApplyFlow-Gmail-Automation
npm test
npm start
```

Open **http://localhost:8765**. Click **Scan inbox**, inspect the five opportunities, expand an application preview, then click **Simulate application**. A confirmation appears and the ledger records the simulated status. Repeated scans do not create duplicate records. No real email is sent. Stop the server with Ctrl+C. To reset the demo, stop the server and delete only .local/demo-jobs.json.

### Demo walk-through

| Fixture | Expected behavior |
|---|---|
| AI Engineer / careers@example.com | 100% match, can simulate |
| Data Engineer / data@example.com | 75% match, can simulate |
| No-reply alert | Blocked |
| Request for registration fee | Blocked |
| Untrusted sender | Matches but delivery blocked |

## 04 / Connect a real Gmail account

1. Visit [Google Cloud Console](https://console.cloud.google.com/). Create a project and enable Gmail API.
2. Configure the OAuth consent screen (Google Auth platform), add yourself as a test user if applicable, and add the Gmail read-only and send scopes.
3. Create an OAuth client of type **Web application**. Add authorized redirect URI `http://localhost:8765/oauth/callback` exactly. Download its JSON.
4. Start and stop the demo once to create the ignored .local directory. Copy the downloaded OAuth JSON to `.local/credentials.json`.
5. Copy `settings.example.json` to `.local/settings.json`. Set your actual name, target roles, real skills, trusted recruiter addresses and threshold. Set live to true. Keep autoSend false initially.
6. Place a verified PDF resume (maximum 5 MB) at `.local/resume.pdf`. Never commit real resumes, credentials or tokens.
7. In Gmail create a label named **ApplyFlow**. Apply it only to genuine, recent recruiter emails that explicitly invite email applications. Verify the recruiter and organization independently before adding an address to trustedSenders.
8. Run npm start. Open the local dashboard and select **Connect Gmail**. Approve both permissions only if comfortable. Click Scan inbox; inspect the exact recipient and draft before approving.
9. For unattended operation, stop the server, set autoSend to true, then restart. The live scanner runs every 10 minutes while the process is running; a manual scan also runs the same automatic policy. Stop the process or set autoSend false and restart to disable it.

**Never use auto-send for unsolicited mass outreach.** Maximum three attempts per rolling 24 hours, one per sender in seven days, and no repeat thread or same sender/subject. Only select messages that explicitly request a direct email application; no job-board scraping or third-party forms. Exact addresses are an allowlist, not a guarantee of sender authenticity. Review manually if uncertain. Stop and investigate any ambiguous delivery in Gmail Sent; the prototype deliberately does not provide an automatic retry.

### Local data and privacy

The demo and live ledgers are separate. Local state stores subjects, addresses, match evidence, statuses, attempt timestamps and returned Gmail IDs; full email bodies are not written to disk. Tokens are local files with restrictive permissions where supported, not encrypted at rest. The dashboard is bound to localhost and checks request origin, CSRF token and host. Do not expose it to the internet or share the machine with untrusted users. To disconnect, stop the app, revoke access in [Google Account connections](https://myaccount.google.com/connections), then remove .local/token.json. Delete the live ledger only after reviewing past attempts: deleting it removes duplicate protection.

## 05 / Source layout

```text
ApplyFlow-Gmail-Automation/
  README.md
  app.mjs                 HTTP server, OAuth, Gmail API, local ledger
  engine.mjs              Matching, policy, draft and fixtures
  engine.test.mjs         12 deterministic tests
  index.html              Responsive client-facing dashboard
  settings.example.json   Synthetic configuration
  package.json            Node scripts (no dependencies)
  .gitignore              Local secrets and state
  docs/dashboard.svg      Illustrative product visual
```

## 06 / Engineering validation

Twelve deterministic matching, safety and duplicate/cooldown assertions passed during source authoring; the equivalent Node test suite is included. Run npm test on your machine. Live Gmail OAuth and delivery are not verified against a real account. This prototype is not a production SaaS, an AI/LLM agent, or an automated job-portal submission tool. HTML-only messages, attachment-backed bodies and messages beyond the first 50 search results are not supported. There is no background execution when the local process is stopped, no real reply/interview classification, no database encryption, no multi-user authentication or billing. Production deployment requires stronger identity, encrypted secret storage, audit and retention controls, integration tests, abuse controls and applicable Google OAuth verification.

Google reference: [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [server-side authorization](https://developers.google.com/workspace/gmail/api/auth/web-server), [send email](https://developers.google.com/workspace/gmail/api/guides/sending).

## 07 / Work with me

**Available for paid customization and implementation discussions.**

Potential engagement options: a custom single-user setup, recruiter-response triage, authorized ATS/API integration, organization-specific matching, dashboards, approval queues, secure deployment and support. These are proposed services, not claims of completed features or guaranteed hiring outcomes. A production project would begin with discovery, agreed scope, privacy requirements and acceptance tests.

Contact: [Vamshi Krishna Macha on GitHub](https://github.com/VamshiKrishnaMacha). Use the GitHub profile's available contact methods to request a demo or discuss a paid engagement.

**Rights:** Public portfolio demonstration; no license to redistribute or commercially reuse is granted by this repository folder. Contact the author for licensing or custom implementation.
