# BuktiKerja: hire on proof, not claims

**Live app:** https://buktikerja.onrender.com (free hosting: the first visit after a pause takes about a minute)
**Team NEXUS** · ATOX–TAMAPUSC Malaysia AI Hackathon 2026 · Education, Skills & Employment

Malaysian SMEs hiring for IT roles are often run by non-technical HR staff who cannot judge a CV's tech claims. Graduates and career switchers with real projects cannot prove them. BuktiKerja checks the code itself.

- **Employers** describe the role in plain words and get a realistic job ad, a pay range from DOSM 2025 data, suggested certificates (any one of a group of equivalents) and screening questions. For each applicant they see the exact lines of code that prove each skill.
- **Job seekers** link a public GitHub project, see each skill as **Proven, Partial or Missing** with links to the exact lines, and get a project idea, free courses and official certificate links for every gap.
- **Quick check:** paste any public repo and any IT job ad for an instant result.

## Try it

On the sign-in page, tap **Demo: SME employer** (Farah) or **Demo: job seeker** (Aina). No sign-up is needed. All demo people, companies and the sample project are fictional.

## How it works

1. Fetch up to 40 files of a public GitHub project, pinned to one commit.
2. Find evidence for each skill the job asks for. Claude (optional, via the Anthropic API) can propose citations; without a key the app runs in a labelled rule-based mode.
3. A verifier that uses no AI re-opens every cited file and rejects any quote that is not on the cited lines. Rejected claims are shown, not hidden.
4. **Proven** needs 2 or more verified citations and at least 30% of the commits. Errors never produce Proven.

## Security

Open **https://buktikerja.onrender.com/#/security** and tap **Run the attacks now**. Your browser sends real attacks to the live server and shows each request, the real reply and the defence. The 10 attacks cover SSRF, prompt injection, fake citations, broken access control, CSRF, data exposure, password guessing and script injection. All 10 were blocked on 6 Dec 2026.

Role separation is tested too: `node role-check.mjs <url>` runs 29 checks that employers and job seekers cannot reach each other's features or anyone else's jobs, applicants or answers.

Key defences: GitHub-only URL allowlist, repo text treated as untrusted data, a no-AI verifier, role and owner checks, JSON-only API with SameSite=Strict cookies, scrypt passwords with a sign-in limit, and a strict Content Security Policy.

Privacy: no IC/MyKad number, race, religion or health data is collected. Consent is asked before any project is read, and users can download or delete their data.

## Run it locally

Needs Node.js 22 or newer. No dependencies to install.

```
node server.mjs
```

Open http://127.0.0.1:4173. To re-run the attack tests from a terminal: `node security-check.mjs http://127.0.0.1:4173`.

## Limits

- Data is kept in memory and resets on restart.
- Evidence comes from public GitHub only. It shows who committed the code, not who typed it.
- Certificates are self-reported. The AI mode has not been tested on the live app. No real user testing yet.

## Data sources

DOSM Salaries and Wages 2025 data via OpenDOSM (CC BY 4.0); Minimum Wages Order 2024. Learning and certificate links go to each provider's own page.
