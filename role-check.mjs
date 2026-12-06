// Role separation test: employers and job seekers can only reach their own side, and only their own data.
// Usage: node role-check.mjs http://127.0.0.1:4173   (needs DEMO accounts on; read-only except two test sign-ups)
import { randomBytes } from "node:crypto";

const BASE = (process.argv[2] || "http://127.0.0.1:4173").replace(/\/$/, "");
let pass = 0, failed = 0;

async function session(loginPath, body) {
  const r = await fetch(BASE + loginPath, { method: "POST", headers: { "content-type": "application/json", origin: BASE }, body: JSON.stringify(body) });
  const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
  if (!r.ok || !cookie) throw new Error(`Could not sign in via ${loginPath}: ${r.status}`);
  return cookie;
}
async function call(cookie, method, path, body) {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", origin: BASE, ...(cookie ? { cookie } : {}) }, body: method === "GET" ? undefined : JSON.stringify(body || {}) });
  let json = null; try { json = await r.json(); } catch {}
  return { status: r.status, json, text: JSON.stringify(json) };
}
function check(name, ok, detail = "") {
  if (ok) pass++; else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${detail}`}`);
}

const sme = await session("/api/demo-login", { role: "sme" });
const cand = await session("/api/demo-login", { role: "candidate" });
// A second employer and a second job seeker (fresh test accounts) to test "only your own data".
const pw = randomBytes(12).toString("base64url");
const tag = randomBytes(4).toString("hex");
const sme2 = await session("/api/signup", { role: "sme", name: "Role Test SME", company: "Role Test Co", email: `sme-${tag}@example.test`, password: pw, consent: true });
const cand2 = await session("/api/signup", { role: "candidate", name: "Role Test Seeker", email: `seeker-${tag}@example.test`, password: pw, consent: true });

// Ids we need: Farah's jobs and applications, and Aina's own view.
const farahJobs = (await call(sme, "GET", "/api/jobs")).json.jobs;
const farahApps = (await call(sme, "GET", "/api/applications")).json.applications;
const job = farahJobs[0].id, app = farahApps[0].id;

console.log("\n# Job seeker cannot use employer features");
for (const [m, p, b] of [
  ["POST", "/api/jobs", { title: "x" }], ["POST", "/api/jobs/suggest", { need: "We need someone to fix our website and database" }],
  ["POST", "/api/jobs/check", {}], ["POST", "/api/certs/insights", {}], ["POST", "/api/questions", {}], ["POST", "/api/grade", {}],
  ["GET", `/api/applications/${app}`], ["POST", `/api/applications/${app}/status`, { status: "shortlisted" }], ["POST", `/api/applications/${app}/evidence`, {}],
]) { const r = await call(cand, m, p, b); check(`job seeker ${m} ${p} is refused`, r.status === 403, r.status); }

console.log("\n# Employer cannot use job seeker features");
for (const [m, p, b] of [
  ["GET", "/api/me/plan"], ["POST", "/api/me/profile", { headline: "x" }], ["POST", "/api/me/evidence", {}], ["POST", `/api/jobs/${job}/apply`, { consent: true }],
]) { const r = await call(sme, m, p, b); check(`employer ${m} ${p} is refused`, r.status === 403, r.status); }

console.log("\n# Each account sees only its own data");
{
  const r = await call(sme2, "GET", "/api/jobs");
  check("another employer sees none of Farah's jobs", r.status === 200 && !r.json.jobs.some((j) => farahJobs.some((f) => f.id === j.id)), r.text.slice(0, 120));
  const one = await call(sme2, "GET", `/api/jobs/${job}`);
  check("another employer cannot open Farah's job (404 hides it)", one.status === 404, one.status);
  const apps = await call(sme2, "GET", "/api/applications");
  check("another employer sees none of Farah's applicants", apps.status === 200 && apps.json.applications.length === 0, apps.json?.applications?.length);
  const a1 = await call(sme2, "GET", `/api/applications/${app}`);
  check("another employer cannot open Farah's applicant", [403, 404].includes(a1.status), a1.status);
  const st = await call(sme2, "POST", `/api/applications/${app}/status`, { status: "rejected" });
  check("another employer cannot change Farah's applicant status", [403, 404].includes(st.status), st.status);
  const c2 = await call(cand2, "GET", "/api/applications");
  check("a new job seeker sees no one else's applications", c2.status === 200 && c2.json.applications.length === 0, c2.json?.applications?.length);
  const ca = await call(cand, "GET", "/api/applications");
  check("Aina's list has only her own applications (no answers or scores of others)", ca.status === 200 && ca.json.applications.every((a) => !("candidate" in a) && !("result" in a)), ca.text.slice(0, 120));
}

console.log("\n# What each side is shown");
{
  const list = await call(cand, "GET", "/api/jobs");
  const detail = await call(cand, "GET", `/api/jobs/${job}`);
  const leaks = (t) => /"answer"|"knockout"|"applicants"|"toReview"|"applications"|"smeId"/.test(t);
  check("job seeker job list has no answer keys, knock-out rules or applicant counts", !leaks(list.text), list.text.match(/"(answer|knockout|applicants|toReview|smeId)"/)?.[0]);
  check("job seeker job page has no answer keys or other applicants", !leaks(detail.text), detail.text.match(/"(answer|knockout|applications|smeId)"/)?.[0]);
  const smeApps = await call(sme, "GET", "/api/applications");
  check("employer never sees a job seeker's email or password", !/"email"|"password"/.test(smeApps.text), "email/password field present");
  const me = await call(cand, "GET", "/api/me");
  check("job seeker's own profile has no password hash", !/"password"/.test(me.text), "password field present");
}

console.log("\n# Signed out");
for (const [m, p] of [["GET", "/api/jobs"], ["GET", "/api/applications"], ["GET", "/api/me/plan"], ["GET", `/api/applications/${app}`], ["POST", "/api/me/evidence"]]) {
  const r = await call(null, m, p, {}); check(`signed out ${m} ${p} is refused`, r.status === 401, r.status);
}

// Clean up the two test accounts.
await call(sme2, "POST", "/api/me/delete", { confirm: "DELETE" });
await call(cand2, "POST", "/api/me/delete", { confirm: "DELETE" });
console.log(`\n${pass} passed, ${failed} failed · ${BASE}`);
process.exit(failed ? 1 : 0);
