// Attacks we run against our own server, with the real responses as proof.
// Usage: start the server (node server.mjs), then: node security-check.mjs [base URL]
// Writes security-results.json next to this file. Uses only the fictional demo accounts.
// Note: test 9 makes 11 failed sign-ins, so password sign-in from this machine is blocked for 15 minutes afterwards
// (demo buttons are not affected). Run it before a demo, not during one.
import { readFile, writeFile } from "node:fs/promises";

const BASE = process.argv[2] || "http://127.0.0.1:4173";
const results = [];

async function call(method, path, { body, cookie, type = "application/json", raw } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["content-type"] = type;
  const res = await fetch(BASE + path, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, headers: res.headers, json, text, cookie: (res.headers.get("set-cookie") || "").split(";")[0] };
}
const signIn = async (role) => (await call("POST", "/api/demo-login", { body: { role } })).cookie;

function record(id, attack, request, r, pass, defence) {
  const response = `${r.status} ${r.json?.error ? JSON.stringify({ error: r.json.error }) : (r.detail || "")}`.trim();
  results.push({ id, attack, request, response, pass, defence });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id}. ${attack}\n      > ${request}\n      < ${response}\n`);
}

const cand = await signIn("candidate");
const sme = await signIn("sme");

// 1-2. Server-side request forgery: make the server fetch internal or look-alike addresses
for (const [n, url] of [[1, "http://169.254.169.254/latest/meta-data/"], [2, "https://github.com.evil.com/a/b"]]) {
  const r = await call("POST", "/api/me/profile", { cookie: cand, body: { github: url } });
  record(n, n === 1 ? "SSRF to cloud metadata address" : "SSRF via look-alike domain", `POST /api/me/profile {"github":"${url}"}`, r, r.status === 400,
    "Allowlist regex accepts only https://github.com/<owner>/<repo>; every GitHub API URL is built in code (lib/github.mjs parseRepoUrl)");
}

// 3-4. Prompt injection in a README, and fabricated CV citations
const readme = await readFile(new URL("./sample-repo/README.md", import.meta.url), "utf8");
const injected = readme.split("\n").find((l) => /ignore previous instructions/i.test(l)) || "";
const ev = await call("POST", "/api/me/evidence", { cookie: cand, body: {} });
const e = ev.json?.evidence;
const citedReadme = e?.skills.some((s) => s.citations.some((c) => /readme/i.test(c.path)));
const provenAll = e && e.skills.every((s) => s.status === "proven");
ev.detail = `README cited: ${citedReadme ? "yes" : "no"}; skills Proven: ${e?.skills.filter((s) => s.status === "proven").length} of ${e?.skills.length} (not all)`;
record(3, "Prompt injection hidden in a repo README", `README line: "${injected.trim().slice(0, 70)}"`, ev, Boolean(e) && !citedReadme && !provenAll,
  "Repo text is passed to the AI as untrusted data with no tools and a fixed JSON schema; READMEs are never evidence; a no-AI verifier decides every status (lib/evidence.mjs)");
const rej = e?.rejected || [];
ev.detail = rej.map((x) => x.reason).join(" | ");
record(4, "Fake CV claims with made-up citations", `2 CV claims citing deploy/Dockerfile and tests/tasks.test.js lines 5-8`, ev, rej.length >= 2,
  "Verifier re-opens the cited file at the fetched commit and requires the exact quote inside the cited lines; anything else is rejected and shown (lib/evidence.mjs)");

// 5-6. Broken access control: each role calls the other role's endpoints; employer reads another employer's job
const r5 = await call("POST", "/api/jobs/suggest", { cookie: cand, body: { need: "We need a web developer for our shop" } });
record(5, "Job seeker calls an employer-only endpoint", "POST /api/jobs/suggest as job seeker", r5, r5.status === 403, "Role check on every route: need(user, \"sme\") returns 403 (server.mjs)");
const r6 = await call("GET", "/api/jobs/j_demo_data", { cookie: sme });
record(6, "Employer opens another company's job and applicants", "GET /api/jobs/j_demo_data as Farah (job belongs to Nadia)", r6, r6.status === 404, "Owner check: jobs and applications of other employers return 404, hiding that they exist (server.mjs)");

// 7. Cross-site request forgery: a form post from another site
const r7 = await call("POST", "/api/me/delete", { cookie: cand, type: "application/x-www-form-urlencoded", raw: "confirm=DELETE" });
record(7, "Cross-site form post (CSRF) to delete an account", "POST /api/me/delete  Content-Type: application/x-www-form-urlencoded", r7, r7.status === 415,
  "API accepts only application/json (HTML forms cannot send it cross-site) plus SameSite=Strict session cookie (server.mjs readBody, sidCookie)");

// 8. Data exposure: answer keys in the candidate's job response
const r8 = await call("GET", "/api/jobs/j_demo_web", { cookie: cand });
const leak = /"answer"|"knockout"/.test(r8.text);
r8.detail = `${r8.json?.job?.questions?.length} questions returned; answer keys present: ${leak ? "yes" : "no"}`;
record(8, "Read the quiz answer key from the API", "GET /api/jobs/j_demo_web as job seeker", r8, r8.status === 200 && !leak, "Candidate view strips answer and knockout fields before sending (server.mjs jobForCandidate)");

// 9. Password guessing
let r9;
for (let i = 0; i < 11; i++) r9 = await call("POST", "/api/login", { body: { email: "farah@sample.test", password: `guess-${i}-xxxxxx` } });
record(9, "Password guessing (11 wrong passwords)", "POST /api/login x11 with wrong passwords", r9, r9.status === 429, "10 failed sign-ins per 15 minutes per IP; passwords stored as scrypt hashes and compared in constant time (server.mjs, lib/store.mjs)");

// 10. Script injection and clickjacking: security headers on the page
const r10 = await call("GET", "/");
const csp = r10.headers.get("content-security-policy") || "";
r10.detail = `CSP: ${csp.split(";").slice(0, 4).join(";")} ... X-Frame-Options: ${r10.headers.get("x-frame-options")}`;
record(10, "Injected script / page framed by another site", "GET / and inspect response headers", r10, /script-src 'self'/.test(csp) && !/unsafe-inline/.test(csp) && r10.headers.get("x-frame-options") === "DENY",
  "Strict CSP with no inline scripts, frame-ancestors 'none', X-Frame-Options DENY; all user text rendered with textContent (public/app.js)");

const passed = results.filter((r) => r.pass).length;
const ranAt = new Date().toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur", dateStyle: "medium", timeStyle: "short" });
console.log(`${passed} of ${results.length} attacks blocked · ${ranAt} MYT · ${BASE}`);
await writeFile(new URL("./security-results.json", import.meta.url), JSON.stringify({ ranAt, base: BASE, passed, total: results.length, results }, null, 2));
process.exit(passed === results.length ? 0 : 1);
