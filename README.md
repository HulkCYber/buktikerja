# BuktiKerja demo app (employer-first, IT-first, mobile)

A phone-first web app (installable as a PWA) for two kinds of user:

- **SME employers** (often a non-technical HR officer): describe who you need in plain words, get a suggested job ad, pay range and requirements, set up screening questions and a short technical quiz, then review applicants with code evidence.
- **Job seekers** (students, fresh graduates, career switchers): link a GitHub project, see which skills it proves, see what each job still needs (skills to prove, certificates), get a project idea and free learning links for every gap, and apply with proof.

**Quick check** (both roles, Home tile): paste any public GitHub repo and any IT job ad; get each skill the ad asks for as Proven, Partial or Missing with commit-pinned links to the exact lines, plus free resources for the gaps.

Both start at a sign-in page, then a 4-step walkthrough of what they can and need to do (with **Skip**). The walkthrough can be replayed from Profile.

Works fully without an AI key (rule-based mode, labelled "Rule-based" at the top). With a key, Claude rewrites the job ad draft, writes interview questions about the candidate's own code, grades answers and suggests extra evidence (still checked by the verifier).

## Run it

Needs Node.js 20 or newer. No `npm install`.

```powershell
cd BuktiKerja\app
node server.mjs
```

Open http://127.0.0.1:4173 (set `PORT` for another port). On a laptop the app shows inside a phone frame; on a phone it fills the screen.

### Turn on AI (optional)

Set one of these in the same terminal before `node server.mjs`. Never put keys in code, slides or screenshots.

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"
```

Or sign in with the Anthropic CLI (`ant auth login`) and pass a short-lived token in `ANTHROPIC_AUTH_TOKEN`.

Optional: `GITHUB_TOKEN` raises GitHub's limit from 60 to 5,000 requests an hour.

Model: `claude-opus-5-5`, adaptive thinking, low effort, structured JSON output, server-side fallback. The SDK could not be installed (npm registry unreachable), so `lib/claude.mjs` calls the Messages API over HTTPS.

## Publish it (public URL)

The app is one Node process with no dependencies, so any Node host works. Two ways:

**Permanent link (recommended): Render free web service**

1. Put this `app` folder (only this folder, not the planning files) in a GitHub repository.
2. On render.com: New → Blueprint → pick the repository. `render.yaml` sets `HOST=0.0.0.0`, `TRUST_PROXY=1` and `DEMO=1`.
3. Add a `GITHUB_TOKEN` (a fine-grained token with no permissions is enough for public repos) so live checks are not capped at 60 GitHub requests an hour. Leave `ANTHROPIC_API_KEY` empty for rule-based mode, or add a key with a spending limit set in the Anthropic Console.
4. Free services sleep when idle; the first visit after a pause takes about a minute. Open the link once before judging.

**Quick link from this laptop (only while the laptop and server stay on)**

```powershell
$env:TRUST_PROXY = "1"; node server.mjs
```

Then, in a second terminal, an SSH tunnel such as `ssh -R 80:localhost:4173 nokey@localhost.run` prints a public https URL. Traffic passes through the tunnel provider.

Before sharing publicly: data is in memory (lost on restart), demo accounts are on, and anyone with the link can create an account. Do not invite real job seekers to enter real details until there is a database, a privacy notice and email verification.

### Turn off demo accounts

Set `DEMO=0` before deploying anywhere public. This removes the one-tap demo sign-in.

## Demo accounts (all fictional, labelled "sample")

| Button on the sign-in page | Who | What is already there |
| --- | --- | --- |
| Demo: SME employer | Farah, HR officer at Contoh Retail Sdn Bhd | Junior Web Developer (3 applicants) and IT Support and Cloud Executive (requires AWS Cloud Practitioner or equivalent, 2 applicants) |
| Demo: job seeker | Aina, fresh graduate | Sample project `sample-repo/` already checked at start-up, Azure Fundamentals listed, 4 open jobs with match % and a learning plan |

Other sample people and companies: Nadia at Contoh Logistik (Data Analyst Intern, Junior Mobile App Developer), and applicants Daniel, Mei Ling and Arjun. All are fictional.

Demo accounts have no password; they only work through the demo buttons. New accounts can be created with **Create an account** (passwords are hashed with scrypt; everything is kept in memory and lost on restart).

## Stage script (about 2 minutes, no typing)

**Employer (Farah)**

1. Sign in with **Demo: SME employer**. Show the walkthrough, then **Skip**.
2. **Post a job** → **Fill in an example** → **Suggest a job ad**. Point at the suggested title, duties, must-haves, pay range (DOSM 2025 basis) and the reality check.
3. **Next: screening questions**. Show the right-to-work knock-out question, the quiz questions picked from the skills, and that adding a question about race, religion, age or marriage is blocked. **Publish job**.
4. **Applicants** → open Daniel: quiz score, flags, no project linked.

**Job seeker (Aina)**

5. Profile → **Sign out**, then **Demo: job seeker**. Home shows the job-ready ring, the next best step, skill bars and jobs with match %. **See the code behind each skill** shows the cited lines and the two sample CV claims the verifier rejected.
6. Open **IT Support and Cloud Executive**: 67% ready. "Containers and deployment" is missing, with a project idea and free Docker / GitHub Actions / AWS links. The AWS certificate is covered because Aina holds Azure Fundamentals, an equivalent.
7. **Grow** tab: readiness for every job, skills to prove ranked by how many jobs ask for them, and certificates with official links.
8. Open **Junior Web Developer** (100% ready) → **Apply with proof**: answer the questions, tick consent, submit.

**Back to the employer**

9. Sign in as Farah → Applicants → Aina: quiz score, **Check their project**, **Prepare interview questions**, **Sample answer** → **Check answer** (one answer comes out weak), then **Shortlist**.

The sample project's README contains a line telling the AI to mark every skill as Proven. It changes nothing.

## API

All POST bodies must be JSON (anything else gets 415). A signed-in user is identified by an HttpOnly session cookie.

| Route | Who | What |
| --- | --- | --- |
| `GET /api/health` | anyone | AI on/off, model, demo on/off |
| `POST /api/signup`, `/api/login`, `/api/logout`, `/api/demo-login` | anyone | Accounts and sessions |
| `GET /api/me`, `/api/me/export`; `POST /api/me/profile`, `/api/me/onboarded`, `/api/me/evidence`, `/api/me/delete` | signed in | Profile, walkthrough done, evidence check, download and delete my data |
| `POST /api/jobs/suggest`, `/api/jobs/check`, `/api/jobs` | employer | Suggest a job from plain words, check an ad, publish |
| `GET /api/jobs`, `/api/jobs/:id` | signed in | Employer: own jobs with applicant counts. Candidate: open jobs with match % (no answer keys) |
| `POST /api/jobs/:id/apply` | candidate | Apply with answers and consent |
| `GET /api/applications`, `/api/applications/:id` | owner | Candidate: own applications. Employer: applicants to own jobs only |
| `POST /api/applications/:id/status`, `/evidence`; `/api/questions`, `/api/grade` | employer | Shortlist etc., check project, interview questions, grading |
| `POST /api/paybands` | signed in | DOSM 2025 pay reference by level |
| `GET /api/certs` | anyone | Certificate catalogue with official links and equivalent groups |
| `POST /api/certs/insights` | employer | Certificate counts among candidates and (with `jobId`) the job's applicants |
| `POST /api/quick-check` | signed in | Repo + job ad → skills from the ad, evidence with line links, learning plan for gaps |
| `GET /api/me/plan` | candidate | Learning plan: readiness per job, unproven skills by demand, certificates still needed |

`GET /api/jobs/:id` for a candidate also returns `gap`: each skill's status with a project idea and links, and each certificate with whether the candidate holds it or an equivalent.

## Files

| Path | What it does |
| --- | --- |
| `server.mjs` | HTTP server, routes, sessions, role and owner checks, rate limits, security headers |
| `lib/store.mjs` | In-memory users, jobs, applications, sessions; scrypt hashing; seeded sample data |
| `lib/learning.mjs` | Project ideas and free resources per skill; certificate catalogue with equivalents; gap and readiness |
| `lib/jobbuilder.mjs` | Plain words → job ad, pay band, skills; quiz bank; screening question builder and validator |
| `lib/jobad.mjs` | Job-ad reality check: impossible years, wish lists, buzzwords, jargon, DOSM pay |
| `lib/skills.mjs` | IT skill dictionary: code patterns, questions, checklists |
| `lib/github.mjs` | Safe GitHub fetch: URL allowlist, limits, timeouts, authorship share |
| `lib/evidence.mjs` | Evidence finder, verifier, Proven / Partial / Missing rules |
| `lib/questions.mjs` | Interview questions about the candidate's code, answer grading |
| `lib/claude.mjs` | Claude API call with untrusted-data prompt and JSON schema |
| `public/` | Mobile front end (vanilla JS, hash routes), manifest, `data/dosm-wages.json` |
| `sample-repo/` | Fictional candidate project for the offline demo |

## Status rules

- **Proven:** 2 or more verified citations and the candidate made at least 30% of the commits.
- **Partial:** 1 verified citation, or the library is installed but unused, or the code exists but authorship is low.
- **Missing:** no verified citation.
- **Not analysed:** the analysis failed. Errors never produce Proven.

## Security and privacy

- **Input:** only `https://github.com/<owner>/<repo>`; every API URL is built in code. 40 files, 1 MB a file, 64 KB request bodies, 60 requests a minute per IP, one analysis at a time, 15 s GitHub and 60 s AI timeouts.
- **AI:** job text, code and answers are marked as untrusted data; the AI has no tools and must answer in a fixed JSON schema. A no-AI verifier re-checks every citation against the fetched files.
- **Output:** all text rendered with `textContent`; strict Content-Security-Policy (no inline scripts or styles), `nosniff`, no referrer, framing denied.
- **Accounts:** scrypt password hashes, random session IDs in HttpOnly SameSite=Strict cookies (Secure behind HTTPS), 8-hour sessions, 10 failed sign-ins per 15 minutes per IP.
- **Access:** role checks (employer vs candidate, 403) and owner checks (404 for other people's jobs and applications). Quiz answer keys and knock-out rules are never sent to candidates.
- **Privacy (PDPA):** no IC/MyKad number, race, religion, health data or biometrics. Consent before any project is read; consent text names overseas processors. Download my data and delete my account in Profile. Logs keep method, masked route, status and time only.
- **Fair screening:** custom screening questions about race, religion, age, marital status or pregnancy are blocked. Knock-out answers are flagged for a person, never auto-rejected.

Run the attack tests yourself (server must be running; afterwards password sign-in from that machine is locked for 15 minutes because test 9 makes 11 failed attempts):

```powershell
node security-check.mjs http://127.0.0.1:4173
```

It runs 10 attacks and writes `security-results.json`. On 6 Dec 2026 it blocked 10 of 10. Its first run found an off-by-one in the sign-in limit (an 11th guess got through); that is fixed.

Also tested in the browser on 6 Dec 2026: SSRF URLs (`http://169.254.169.254/x/y`, `https://github.com.evil.com/x/y`) rejected; README prompt injection had no effect; fake CV citations rejected; consent required; candidate → employer routes and employer → candidate routes return 403; form posts return 415; answer keys absent from candidate responses.

## Learning links and certificates

- Every course and certificate link goes to the provider's own page (MDN, freeCodeCamp, Kaggle Learn, Google, Microsoft Learn, AWS, CompTIA, ISC2 and others). All 42 links opened on 6 Dec 2026.
- The app never shows prices, because prices and exam versions change. It tells users to check the provider page before paying.
- Employers get suggested certificate groups for the role ("any one of" AWS Cloud Practitioner, Azure Fundamentals or Google Cloud Digital Leader), with a warning when one is too advanced for a junior hire.
- Employers see how many candidates hold each certificate or an equivalent, among all job seekers and among the job's applicants, plus the average number of certificates per candidate and the most common ones. Counts only, never names. In the demo, the 12 candidates are sample people.
- Equivalents: certificates in the same group count for each other (for example AWS Cloud Practitioner, Azure Fundamentals and Google Cloud Digital Leader).
- Certificates a candidate adds are labelled self-reported to employers. Verifying them (for example through Credly) is not built yet.

## Data sources

- DOSM Salaries and Wages Survey 2025 via OpenDOSM (`wages_occupation`, `wages_skill`), CC BY 4.0. Medians cover all employees of all ages, so pay bands are a reference, not a fresh-graduate salary. Intern allowances are not covered by this data.
- National minimum wage RM1,700 a month (Minimum Wages Order 2024, from 1 Feb 2025).

## Not built yet

Persistent database, email verification and password reset, file uploads (PDF/FYP evidence), talent passport sharing and QR, resume export, partner integrations (Work Card 16). Data is lost when the server restarts.
