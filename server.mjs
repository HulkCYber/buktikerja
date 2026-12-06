// BuktiKerja demo server. Node 20+ with no dependencies: `node server.mjs`
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, normalize, extname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { checkJobAd } from "./lib/jobad.mjs";
import { assess } from "./lib/evidence.mjs";
import { parseRepoUrl, fetchRepo, listRepos, MAX_FILES } from "./lib/github.mjs";
import { pickCitations, makeQuestions, grade } from "./lib/questions.mjs";
import { aiEnabled, askJSON, MODEL } from "./lib/claude.mjs";
import { answerHelp } from "./lib/help.mjs";
import { SKILL_BY_ID } from "./lib/skills.mjs";
import { suggestJob, cleanQuestions, LEVEL_LABEL, payBand } from "./lib/jobbuilder.mjs";
import { RESOURCES, certView, certCatalog, cleanCerts, gapFor, certInsights, groupMembers } from "./lib/learning.mjs";
import { db, id, hashPassword, checkPassword, createSession, getSessionUser, endSession, publicUser, scoreApplication } from "./lib/store.mjs";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC = join(ROOT, "public");
const SAMPLE = join(ROOT, "sample-repo");
const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || "127.0.0.1";
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const DEMO = process.env.DEMO !== "0"; // one-tap demo accounts; set DEMO=0 to switch off

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".jpeg": "image/jpeg", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };
const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

// ---------- helpers ----------
const send = (res, status, body, extra = {}) => {
  res.writeHead(status, { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra });
  res.end(JSON.stringify(body));
};
const fail = (res, status, message) => send(res, status, { error: message });
const httpError = (status, message) => Object.assign(new Error(message), { status });

async function readBody(req, limit = 64 * 1024) {
  if (!String(req.headers["content-type"] || "").startsWith("application/json")) throw httpError(415, "Send JSON");
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw httpError(413, "Request too large");
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); }
  catch { throw httpError(400, "Invalid JSON"); }
}

const cookies = (req) => Object.fromEntries(String(req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter((p) => p[0]).map(([k, ...v]) => [k, v.join("=")]));
const sidCookie = (req, sid, maxAge) => `sid=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`;

// Per-IP limits: 300 actions a minute overall (a venue's shared Wi-Fi is one IP), 10 failed sign-ins per 15 minutes,
// up to 3 analyses at a time.
const hits = new Map(), failedLogins = new Map(), failedUnlocks = new Map(), helpHits = new Map(), repoHits = new Map(), busy = new Map();
const DEMO_IDS = new Set(["u_sme_demo", "u_cand_demo"]);
function tooMany(map, ip, windowMs, max, add = true) {
  const now = Date.now();
  const h = (map.get(ip) || []).filter((t) => now - t < windowMs);
  if (add) h.push(now);
  map.set(ip, h);
  return h.length > max;
}

function need(user, role) {
  if (!user) throw httpError(401, "Please sign in");
  if (role && user.role !== role) throw httpError(403, "This page is not available for your account type");
  return user;
}

const str = (v, max) => String(v ?? "").trim().slice(0, max);
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

// ---------- evidence ----------
async function loadSampleFiles() {
  const out = [];
  async function walk(dir) {
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) await walk(p);
      else out.push({ path: relative(SAMPLE, p).split(sep).join("/"), text: await readFile(p, "utf8") });
    }
  }
  await walk(SAMPLE);
  return out;
}

// Claims from the (fictional) sample CV. They go through the same verifier as everything else.
const SAMPLE_CV_CLAIMS = [
  { skill: "devops", path: "deploy/Dockerfile", start: 1, end: 3, quote: "FROM node:20-alpine", source: "cv", note: "CV: \"Containerised the app with Docker\"" },
  { skill: "testing", path: "tests/tasks.test.js", start: 5, end: 8, quote: "expect(res.body.length).toBe(3)", source: "cv", note: "CV: \"Wrote tests that check the task list\"" },
];

async function aiCitations(files, skillIds) {
  if (!aiEnabled() || !skillIds.length) return [];
  let budget = 60_000;
  const parts = [];
  for (const f of files) {
    if (/\.(md|lock)$/i.test(f.path)) continue;
    const numbered = f.text.split(/\r?\n/).slice(0, 300).map((l, i) => `${i + 1}| ${l}`).join("\n");
    if (numbered.length > budget) break;
    budget -= numbered.length;
    parts.push(`=== FILE: ${f.path}\n${numbered}`);
  }
  const skills = skillIds.map((sid) => `${sid}: ${SKILL_BY_ID[sid].name}`).join("\n");
  try {
    const out = await askJSON({
      task: `Find evidence in this repository for these skills:\n${skills}\nFor each citation give the skill id, file path, start and end line (at most 10 lines apart) and an exact quote copied from one of those lines (without the "N| " prefix). Only cite code that really shows the skill. At most 2 citations per skill.`,
      data: parts.join("\n\n"),
      schema: { type: "object", additionalProperties: false, required: ["citations"], properties: { citations: { type: "array", items: { type: "object", additionalProperties: false, required: ["skill", "path", "start", "end", "quote"], properties: { skill: { type: "string" }, path: { type: "string" }, start: { type: "integer" }, end: { type: "integer" }, quote: { type: "string" } } } } } },
      maxTokens: 6000,
    });
    return (out.citations || []).slice(0, 30);
  } catch { return []; }
}

// github: "sample:kedai-tasks" or a GitHub URL. Throws user-facing errors.
async function runEvidence(github, skillIds, ip) {
  if ((busy.get(ip) || 0) >= 3) throw httpError(429, "Too many checks running from your network. Please wait a few seconds.");
  busy.set(ip, (busy.get(ip) || 0) + 1);
  try {
    if (github === "sample:kedai-tasks") {
      const files = await loadSampleFiles();
      const ai = await aiCitations(files, skillIds);
      const result = assess({ files, skillIds, aiCitations: [...SAMPLE_CV_CLAIMS, ...ai], ownership: { ok: true }, linkFor: null });
      return { ...result, repo: { label: "kedai-tasks (fictional sample)", sha: null, filesRead: files.length, totalCodeFiles: files.length, ownership: "sample candidate made 100% of the commits", sample: true } };
    }
    const parsed = parseRepoUrl(github);
    if (!parsed) throw httpError(400, "Paste a public GitHub project link like https://github.com/name/project");
    let repo;
    try { repo = await fetchRepo(parsed, parsed.owner); }
    catch (e) { throw httpError(e.user ? 400 : 502, e.user ? e.message : "Could not analyse this project. Nothing was marked as proven."); }
    const ai = await aiCitations(repo.files, skillIds);
    const result = assess({ files: repo.files, skillIds, aiCitations: ai, ownership: repo.ownership, linkFor: repo.linkFor });
    return { ...result, repo: { label: `${repo.owner}/${repo.repo}`, sha: repo.sha, filesRead: repo.files.length, totalCodeFiles: repo.totalCodeFiles, maxFiles: MAX_FILES, ownership: repo.ownership.reason, sample: false } };
  } finally { const n = (busy.get(ip) || 1) - 1; if (n > 0) busy.set(ip, n); else busy.delete(ip); }
}

// ---------- views ----------
const jobForCandidate = (j) => ({
  id: j.id, company: j.company, title: j.title, level: j.level, levelLabel: LEVEL_LABEL[j.level], location: j.location, mode: j.mode, payMin: j.payMin, payMax: j.payMax,
  summary: j.summary, responsibilities: j.responsibilities, must: j.must, nice: j.nice, skills: j.skills.map((s) => ({ id: s, name: SKILL_BY_ID[s]?.name || s })), createdAt: j.createdAt,
  questions: j.questions.map(({ answer, knockout, ...q }) => q), // never send correct answers to candidates
  certs: (j.certs || []).map((c) => ({ ...certView(c.id), required: c.required })),
});
const skillName = (s) => SKILL_BY_ID[s]?.name || s;
const candidatePool = () => [...db.users.values()].filter((u) => u.role === "candidate").map((u) => u.profile);
// Skills open jobs ask for that this candidate has not proven yet, most-demanded first.
function planFor(user) {
  const open = [...db.jobs.values()].filter((j) => j.status === "open");
  const gaps = open.map((j) => ({ job: { id: j.id, title: j.title, company: j.company }, gap: gapFor(user.profile, j, skillName) }));
  const skills = new Map(), certs = new Map();
  for (const { job, gap } of gaps) {
    for (const s of gap.skills) if (s.status !== "proven") { const e = skills.get(s.id) || { id: s.id, name: s.name, status: s.status, plan: s.plan, jobs: [] }; e.jobs.push(job.title); skills.set(s.id, e); }
    for (const c of gap.certs) if (c.met === "no") { const e = certs.get(c.id) || { ...c, jobs: [] }; e.jobs.push(job.title); e.required = e.required || c.required; certs.set(c.id, e); }
  }
  const order = { missing: 0, not_checked: 1, not_analysed: 1, partial: 2 };
  return {
    skills: [...skills.values()].sort((a, b) => b.jobs.length - a.jobs.length || order[a.status] - order[b.status]),
    certs: [...certs.values()].sort((a, b) => Number(b.required) - Number(a.required) || b.jobs.length - a.jobs.length),
    jobs: gaps.map(({ job, gap }) => ({ ...job, ready: gap.ready })).sort((a, b) => b.ready - a.ready),
  };
}
const appsFor = (jobId) => [...db.applications.values()].filter((a) => a.jobId === jobId);
function appForSme(a) {
  const c = db.users.get(a.candidateId);
  const j = db.jobs.get(a.jobId);
  return { id: a.id, jobId: a.jobId, jobTitle: j?.title, status: a.status, createdAt: a.createdAt, result: a.result, github: a.github, candidate: c ? publicUser(c) : { name: "Deleted account" }, certs: c ? (c.profile?.certs || []).map(certView).filter(Boolean) : [], jobCerts: (j?.certs || []).map((x) => ({ ...certView(x.id), required: x.required })), evidence: a.evidence || null, answers: a.answers, questions: j?.questions || [] };
}
function matchFor(user, job) {
  const ev = user.profile?.evidence;
  if (!ev) return null;
  const proven = new Set(ev.skills.filter((s) => s.status === "proven").map((s) => s.id));
  const partial = new Set(ev.skills.filter((s) => s.status === "partial").map((s) => s.id));
  const score = job.skills.reduce((t, s) => t + (proven.has(s) ? 1 : partial.has(s) ? 0.5 : 0), 0);
  return Math.round((score / job.skills.length) * 100);
}

// ---------- API ----------
async function api(req, res, path, ip) {
  const sid = cookies(req).sid;
  const user = getSessionUser(sid);

  if (req.method === "GET") {
    if (path === "/api/health") return send(res, 200, { ai: aiEnabled(), model: aiEnabled() ? MODEL : null, demo: DEMO });
    if (path === "/api/certs") return send(res, 200, { certs: certCatalog() });
    if (path === "/api/me/plan") { need(user, "candidate"); return send(res, 200, planFor(user)); }
    if (path === "/api/me") return send(res, 200, { user: user ? publicUser(user, true) : null });
    if (path === "/api/me/export") {
      need(user);
      const mine = [...db.applications.values()].filter((a) => a.candidateId === user.id);
      const { password, ...rest } = user;
      return send(res, 200, { exportedAt: new Date().toISOString(), account: rest, applications: mine }, { "content-disposition": "attachment; filename=buktikerja-my-data.json" });
    }
    if (path === "/api/jobs") {
      need(user);
      if (user.role === "sme") {
        return send(res, 200, { jobs: [...db.jobs.values()].filter((j) => j.smeId === user.id).map((j) => {
          const apps = appsFor(j.id);
          return { ...jobForCandidate(j), applicants: apps.length, toReview: apps.filter((a) => a.status === "new").length, status: j.status };
        }) });
      }
      return send(res, 200, { jobs: [...db.jobs.values()].filter((j) => j.status === "open").map((j) => ({ ...jobForCandidate(j), match: matchFor(user, j), applied: [...db.applications.values()].some((a) => a.jobId === j.id && a.candidateId === user.id) })) });
    }
    let m;
    if ((m = path.match(/^\/api\/jobs\/([\w-]{1,40})$/))) {
      need(user);
      const j = db.jobs.get(m[1]);
      if (!j) return fail(res, 404, "Job not found");
      if (user.role === "sme") {
        if (j.smeId !== user.id) return fail(res, 404, "Job not found"); // owner only; 404 hides existence
        return send(res, 200, { job: { ...j, levelLabel: LEVEL_LABEL[j.level], certs: (j.certs || []).map((c) => ({ ...certView(c.id), required: c.required })) }, applications: appsFor(j.id).map(appForSme) });
      }
      if (j.status !== "open") return fail(res, 404, "Job not found");
      return send(res, 200, { job: { ...jobForCandidate(j), match: matchFor(user, j) }, gap: gapFor(user.profile, j, skillName), applied: [...db.applications.values()].some((a) => a.jobId === j.id && a.candidateId === user.id) });
    }
    if (path === "/api/applications") {
      need(user);
      if (user.role === "sme") {
        const mine = new Set([...db.jobs.values()].filter((j) => j.smeId === user.id).map((j) => j.id));
        return send(res, 200, { applications: [...db.applications.values()].filter((a) => mine.has(a.jobId)).map(appForSme) });
      }
      return send(res, 200, { applications: [...db.applications.values()].filter((a) => a.candidateId === user.id).map((a) => {
        const j = db.jobs.get(a.jobId);
        return { id: a.id, jobId: a.jobId, jobTitle: j?.title, company: j?.company, status: a.status, createdAt: a.createdAt };
      }) });
    }
    if ((m = path.match(/^\/api\/applications\/([\w-]{1,40})$/))) {
      need(user, "sme");
      const a = db.applications.get(m[1]);
      const j = a && db.jobs.get(a.jobId);
      if (!a || !j || j.smeId !== user.id) return fail(res, 404, "Application not found");
      return send(res, 200, { application: appForSme(a), job: j });
    }
    return fail(res, 404, "Not found");
  }

  if (req.method !== "POST") return fail(res, 405, "Method not allowed");
  if (tooMany(hits, ip, 60_000, 300)) return fail(res, 429, "Too many requests. Wait a minute and try again.");
  const body = await readBody(req);

  // ----- helpbot: how-to questions only; 20 questions per 10 minutes per network to cap AI cost -----
  if (path === "/api/help") {
    const question = str(body.question, 500);
    if (question.length < 2) return fail(res, 400, "Type a question first");
    if (tooMany(helpHits, ip, 10 * 60_000, 20)) return fail(res, 429, "That's a lot of questions. Try again in a few minutes, or take the guided tour.");
    return send(res, 200, await answerHelp(question, user?.role || null));
  }

  // ----- shared demo accounts: changes need the team's demo password -----
  // Visitors can look around and run checks, but saving, posting, applying or changing a status on the
  // two shared demo accounts needs DEMO_EDIT_PASSWORD (set in the hosting dashboard, never in code).
  // With no password set, the demo accounts are read-only for everyone.
  if (path === "/api/demo-unlock") {
    need(user);
    if (!DEMO_IDS.has(user.id)) return fail(res, 400, "Only the shared demo accounts need unlocking");
    if (tooMany(failedUnlocks, ip, 15 * 60_000, 9, false)) return fail(res, 429, "Too many wrong passwords. Try again in 15 minutes.");
    const want = process.env.DEMO_EDIT_PASSWORD || "";
    const got = String(body.password || "").slice(0, 200);
    const ok = want.length > 0 && timingSafeEqual(createHash("sha256").update(got).digest(), createHash("sha256").update(want).digest());
    if (!ok) { tooMany(failedUnlocks, ip, 15 * 60_000, 10); return fail(res, 403, want ? "Wrong demo password" : "Editing the demo accounts is switched off"); }
    db.sessions.get(sid).demoEdit = true;
    return send(res, 200, { ok: true });
  }
  // Role checks first, so a wrong-role request still gets its normal 403.
  const role = user?.role;
  const demoWrite = (role === "candidate" && path === "/api/me/profile") || (role === "sme" && path === "/api/jobs") || (role === "candidate" && /^\/api\/jobs\/[\w-]{1,40}\/apply$/.test(path)) || (role === "sme" && /^\/api\/applications\/[\w-]{1,40}\/status$/.test(path));
  // A bad project link is refused by the normal check below (nothing is saved), so the security tests see the real defence.
  const badLink = path === "/api/me/profile" && body.github !== undefined && ((g) => g && g !== "sample:kedai-tasks" && !parseRepoUrl(g))(str(body.github, 200));
  if (demoWrite && !badLink && user && DEMO_IDS.has(user.id) && !db.sessions.get(sid)?.demoEdit) {
    return send(res, 423, { error: "This is a shared demo account, so changes need the team's demo password.", demoLocked: true });
  }

  // ----- accounts -----
  if (path === "/api/demo-login") {
    if (!DEMO) return fail(res, 404, "Not found");
    const u = db.users.get(body.role === "sme" ? "u_sme_demo" : "u_cand_demo");
    if (!u) return fail(res, 503, "The demo account is being reset. Try again in a minute.");
    const s = createSession(u.id);
    return send(res, 200, { user: publicUser(u, true) }, { "set-cookie": sidCookie(req, s, 28800) });
  }
  if (path === "/api/signup") {
    const role = body.role === "sme" ? "sme" : "candidate";
    const name = str(body.name, 80), email = str(body.email, 254).toLowerCase(), password = String(body.password || "");
    if (!name || !EMAIL_RE.test(email)) return fail(res, 400, "Enter your name and a valid email");
    if (password.length < 10 || password.length > 200) return fail(res, 400, "Use a password of at least 10 characters");
    if (body.consent !== true) return fail(res, 400, "Please agree to the privacy notice");
    if (role === "sme" && !str(body.company, 120)) return fail(res, 400, "Enter your company name");
    if ([...db.users.values()].some((u) => u.email === email)) return fail(res, 400, "Could not create the account. If you already have one, sign in instead.");
    const u = { id: `u_${id(9)}`, role, name, email, password: hashPassword(password), onboarded: false, createdAt: new Date().toISOString() };
    if (role === "sme") u.company = str(body.company, 120);
    else { u.profile = { type: ["student", "fresh", "switcher"].includes(body.type) ? body.type : "fresh", github: null, headline: "" }; u.stats = { views: 0, shares: 0 }; }
    db.users.set(u.id, u);
    return send(res, 200, { user: publicUser(u, true) }, { "set-cookie": sidCookie(req, createSession(u.id), 28800) });
  }
  if (path === "/api/login") {
    // Block from the 11th attempt: 10 failures already in the window means no more tries (found by security-check.mjs, test 9).
    if (tooMany(failedLogins, ip, 15 * 60_000, 9, false)) return fail(res, 429, "Too many failed sign-ins. Try again in 15 minutes.");
    const email = str(body.email, 254).toLowerCase();
    const u = [...db.users.values()].find((x) => x.email === email);
    if (!u || !u.password || !checkPassword(String(body.password || "").slice(0, 200), u.password)) {
      tooMany(failedLogins, ip, 15 * 60_000, 10);
      return fail(res, 401, "Wrong email or password");
    }
    return send(res, 200, { user: publicUser(u, true) }, { "set-cookie": sidCookie(req, createSession(u.id), 28800) });
  }
  if (path === "/api/logout") {
    if (sid) endSession(sid);
    return send(res, 200, { ok: true }, { "set-cookie": sidCookie(req, "", 0) });
  }
  if (path === "/api/me/onboarded") { need(user).onboarded = body.done !== false; return send(res, 200, { ok: true }); }
  if (path === "/api/me/profile") {
    need(user, "candidate");
    if (body.github !== undefined) {
      const g = str(body.github, 200);
      if (g && g !== "sample:kedai-tasks" && !parseRepoUrl(g)) return fail(res, 400, "Paste a public GitHub project link like https://github.com/name/project");
      if (g !== user.profile.github) user.profile.evidence = null;
      user.profile.github = g || null;
    }
    if (body.headline !== undefined) user.profile.headline = str(body.headline, 200);
    if (Array.isArray(body.certs)) user.profile.certs = [...new Set(body.certs.filter((c) => certView(c)))].slice(0, 10);
    return send(res, 200, { user: publicUser(user, true) });
  }
  if (path === "/api/me/evidence") {
    need(user, "candidate");
    if (!user.profile.github) return fail(res, 400, "Add your GitHub project link first");
    user.profile.evidence = await runEvidence(user.profile.github, [], ip);
    user.profile.evidence.checkedAt = new Date().toISOString();
    return send(res, 200, { evidence: user.profile.evidence });
  }
  if (path === "/api/me/delete") {
    need(user);
    if (body.confirm !== "DELETE") return fail(res, 400, "Type DELETE to confirm");
    if (DEMO_IDS.has(user.id)) return fail(res, 403, "The shared demo accounts can't be deleted. Sign up to try deleting your own data.");
    for (const [k, a] of db.applications) if (a.candidateId === user.id) db.applications.delete(k);
    for (const [k, s] of db.sessions) if (s.userId === user.id) db.sessions.delete(k);
    db.users.delete(user.id);
    return send(res, 200, { ok: true }, { "set-cookie": sidCookie(req, "", 0) });
  }

  // ----- Quick check (core flow): any public repo + any job ad -> Proven / Partial / Missing with links -----
  if (path === "/api/quick-check") {
    need(user);
    const github = str(body.github, 200);
    let ad, job = null;
    if (body.jobId) {
      // A job already on BuktiKerja: use its own skill list. Job seekers can pick open jobs; employers their own jobs.
      const j = db.jobs.get(str(body.jobId, 40));
      if (!j || (user.role === "sme" ? j.smeId !== user.id : j.status !== "open")) return fail(res, 404, "Job not found");
      ad = { requiredSkills: j.skills.map((id) => ({ id, name: skillName(id) })), findings: [] };
      job = { id: j.id, title: j.title, company: j.company };
    } else {
      const jobText = str(body.jobText, 20000);
      if (jobText.length < 30) return fail(res, 400, "Choose a job, or paste a job ad (at least a few lines)");
      ad = checkJobAd({ title: str(body.title, 200), text: jobText, level: ["intern", "fresh", "mid", "senior"].includes(body.level) ? body.level : "fresh" });
    }
    if (github !== "sample:kedai-tasks" && body.consent !== true) return fail(res, 400, "Confirm the project is yours or you have the owner's permission");
    const ids = ad.requiredSkills.map((s) => s.id);
    if (!ids.length) return fail(res, 400, "We could not find IT skills in this ad. Try an ad for a technical role.");
    const evidence = await runEvidence(github, ids, ip);
    return send(res, 200, { job, skills: ad.requiredSkills, findings: ad.findings, evidence, plans: Object.fromEntries(ids.map((i) => [i, RESOURCES[i] || null])) });
  }

  // ----- Any signed-in user: list a GitHub user's public projects to pick from -----
  if (path === "/api/github/repos") {
    need(user);
    const name = str(body.user, 60).replace(/^@/, "");
    if (tooMany(repoHits, ip, 10 * 60_000, 20)) return fail(res, 429, "Too many lookups. Try again in a few minutes, or paste a project link.");
    try { return send(res, 200, { user: name, repos: await listRepos(name) }); }
    catch (e) { return fail(res, e.user ? 400 : 502, e.user ? e.message : "Could not reach GitHub. Try again, or paste a project link."); }
  }

  // ----- SME: certificate market insight (counts only, no names) -----
  if (path === "/api/certs/insights") {
    need(user, "sme");
    const ids = (Array.isArray(body.ids) ? body.ids : []).map((x) => str(x, 40));
    const out = certInsights(candidatePool(), ids);
    if (body.jobId) {
      const j = db.jobs.get(str(body.jobId, 40));
      if (!j || j.smeId !== user.id) return fail(res, 404, "Job not found");
      const applicants = appsFor(j.id).map((a) => db.users.get(a.candidateId)?.profile).filter(Boolean);
      out.applicants = certInsights(applicants, ids);
    }
    return send(res, 200, out);
  }

  // ----- SME: job builder -----
  if (path === "/api/jobs/suggest") {
    need(user, "sme");
    const level = ["intern", "fresh", "mid", "senior"].includes(body.level) ? body.level : "fresh";
    const mode = ["On site", "Hybrid", "Remote"].includes(body.mode) ? body.mode : "On site";
    const need_ = str(body.need, 4000);
    if (need_.length < 15) return fail(res, 400, "Describe the role in a sentence or two first");
    const draft = suggestJob({ need: need_, level, location: str(body.location, 80), mode });
    draft.source = "rules";
    if (aiEnabled()) {
      try {
        const out = await askJSON({
          task: `An SME owner described a technical hire in their own words. Improve this draft job ad for a ${level} role. Keep it honest and realistic for a Malaysian SME: no years-of-experience demands for junior roles, at most 4 must-haves, plain English. Return a title, a one-line summary, 3 to 5 responsibilities, must-haves and nice-to-haves. Do not invent pay.`,
          data: `OWNER'S WORDS:\n${need_}\n\nRULE-BASED DRAFT:\n${JSON.stringify({ title: draft.title, summary: draft.summary, responsibilities: draft.responsibilities, must: draft.must, nice: draft.nice })}`,
          schema: { type: "object", additionalProperties: false, required: ["title", "summary", "responsibilities", "must", "nice"], properties: { title: { type: "string" }, summary: { type: "string" }, responsibilities: { type: "array", items: { type: "string" } }, must: { type: "array", items: { type: "string" } }, nice: { type: "array", items: { type: "string" } } } },
        });
        Object.assign(draft, { title: str(out.title, 120), summary: str(out.summary, 300), responsibilities: out.responsibilities.slice(0, 6).map((x) => str(x, 200)), must: out.must.slice(0, 4).map((x) => str(x, 200)), nice: out.nice.slice(0, 5).map((x) => str(x, 200)), source: "ai" });
      } catch { /* keep rule-based draft */ }
    }
    return send(res, 200, { draft, check: checkJobAd({ title: draft.title, text: [draft.summary, ...draft.responsibilities, ...draft.must, ...draft.nice].join("\n"), level, payMin: draft.payMin, payMax: draft.payMax }) });
  }
  if (path === "/api/jobs/check") {
    need(user, "sme");
    const level = ["intern", "fresh", "mid", "senior"].includes(body.level) ? body.level : "fresh";
    return send(res, 200, checkJobAd({ title: str(body.title, 200), text: str(body.text, 20000), level, payMin: body.payMin, payMax: body.payMax }));
  }
  if (path === "/api/jobs") {
    need(user, "sme");
    const level = ["intern", "fresh", "mid", "senior"].includes(body.level) ? body.level : "fresh";
    const list = (v, n) => (Array.isArray(v) ? v : []).map((x) => str(x, 200)).filter(Boolean).slice(0, n);
    const job = {
      id: `j_${id(9)}`, smeId: user.id, company: user.company, status: "open", createdAt: new Date().toISOString().slice(0, 10),
      title: str(body.title, 120), level, location: str(body.location, 80), mode: ["On site", "Hybrid", "Remote"].includes(body.mode) ? body.mode : "On site",
      payMin: Number(body.payMin) > 0 ? Math.round(Number(body.payMin)) : null, payMax: Number(body.payMax) > 0 ? Math.round(Number(body.payMax)) : null,
      summary: str(body.summary, 300), responsibilities: list(body.responsibilities, 8), must: list(body.must, 6), nice: list(body.nice, 6),
      skills: (Array.isArray(body.skills) ? body.skills : []).filter((s) => SKILL_BY_ID[s]).slice(0, 6),
      questions: cleanQuestions(body.questions),
      certs: cleanCerts(body.certs),
    };
    if (!job.title || !job.summary) return fail(res, 400, "Add a title and a summary");
    if (job.payMin && job.payMax && job.payMax < job.payMin) return fail(res, 400, "Pay 'to' must be at least pay 'from'");
    db.jobs.set(job.id, job);
    return send(res, 200, { job });
  }

  let m;
  // ----- candidate: apply -----
  if ((m = path.match(/^\/api\/jobs\/([\w-]{1,40})\/apply$/))) {
    need(user, "candidate");
    const j = db.jobs.get(m[1]);
    if (!j || j.status !== "open") return fail(res, 404, "Job not found");
    if ([...db.applications.values()].some((a) => a.jobId === j.id && a.candidateId === user.id)) return fail(res, 400, "You have already applied for this job");
    if (body.consent !== true) return fail(res, 400, "Please agree to share your answers and project with this employer");
    const answers = {};
    let github = null;
    for (const q of j.questions) {
      const a = body.answers?.[q.id];
      if (q.type === "yesno") { if (a !== "yes" && a !== "no") return fail(res, 400, `Please answer: ${q.text}`); answers[q.id] = a; }
      else if (q.type === "mcq") { const n = Number(a); if (!Number.isInteger(n) || n < 0 || n >= q.options.length) return fail(res, 400, `Please answer: ${q.text}`); answers[q.id] = n; }
      else if (q.type === "text") { const t = str(a, 1500); if (t.length < 20) return fail(res, 400, "Please write at least a sentence about your project"); answers[q.id] = t; }
      else if (q.type === "github") {
        const g = str(a, 200);
        if (g && g !== "sample:kedai-tasks" && !parseRepoUrl(g)) return fail(res, 400, "Paste a public GitHub project link like https://github.com/name/project");
        answers[q.id] = g; github = g || null;
      }
    }
    const app = { id: `a_${id(9)}`, jobId: j.id, candidateId: user.id, answers, github, status: "new", createdAt: new Date().toISOString().slice(0, 10) };
    app.result = scoreApplication(j, app);
    db.applications.set(app.id, app);
    return send(res, 200, { ok: true, id: app.id });
  }

  // ----- SME: review an application -----
  if ((m = path.match(/^\/api\/applications\/([\w-]{1,40})\/(status|evidence)$/))) {
    need(user, "sme");
    const a = db.applications.get(m[1]);
    const j = a && db.jobs.get(a.jobId);
    if (!a || !j || j.smeId !== user.id) return fail(res, 404, "Application not found");
    if (m[2] === "status") {
      if (!["new", "shortlisted", "interview", "not_progressing"].includes(body.status)) return fail(res, 400, "Unknown status");
      a.status = body.status;
      return send(res, 200, { ok: true });
    }
    if (!a.github) return fail(res, 400, "This applicant did not share a project link. Ask them for one, or judge on the interview.");
    a.evidence = await runEvidence(a.github, j.skills, ip);
    return send(res, 200, { evidence: a.evidence });
  }

  // ----- screening tools (signed-in SMEs) -----
  if (path === "/api/questions") {
    need(user, "sme");
    const skills = Array.isArray(body.skills) ? body.skills : [];
    const clean = skills.map((s) => ({ status: s.status, citations: (s.citations || []).filter((c) => SKILL_BY_ID[c.skill]).map((c) => ({ skill: c.skill, path: str(c.path, 300), start: Number(c.start), end: Number(c.end), snippet: String(c.snippet || "").slice(0, 4000) })) }));
    return send(res, 200, await makeQuestions(pickCitations(clean)));
  }
  if (path === "/api/grade") {
    need(user, "sme");
    return send(res, 200, await grade({ question: str(body.question, 600), answer: body.answer, snippet: String(body.snippet || "").slice(0, 4000), covers: (body.covers || []).slice(0, 5).map(String) }));
  }
  if (path === "/api/paybands") return send(res, 200, { intern: payBand("intern"), fresh: payBand("fresh"), mid: payBand("mid"), senior: payBand("senior") });

  return fail(res, 404, "Not found");
}

// ---------- static files ----------
async function serveStatic(res, path) {
  const rel = path === "/" ? "index.html" : decodeURIComponent(path).replace(/^\/+/, "");
  const file = normalize(join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + sep)) return fail(res, 403, "Forbidden");
  try {
    if (!(await stat(file)).isFile()) throw new Error();
    res.writeHead(200, { ...SECURITY_HEADERS, "content-type": TYPES[extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(await readFile(file));
  } catch {
    fail(res, 404, "Not found");
  }
}

createServer(async (req, res) => {
  const started = Date.now();
  // Behind a hosting proxy or tunnel every request comes from the proxy, so read the client IP it forwards (only when told to).
  const ip = (TRUST_PROXY && String(req.headers["x-forwarded-for"] || "").split(",")[0].trim()) || req.socket.remoteAddress || "?";
  const path = new URL(req.url, "http://x").pathname;
  try {
    if (path.startsWith("/api/")) await api(req, res, path, ip);
    else if (req.method === "GET" || req.method === "HEAD") await serveStatic(res, path);
    else fail(res, 405, "Method not allowed");
  } catch (e) {
    if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : "Something went wrong");
  } finally {
    // Events only: no bodies, no IDs, no personal data.
    console.log(`${req.method} ${path.startsWith("/api/") ? path.replace(/\/[aju]_[\w-]+/g, "/:id") : "static"} ${res.statusCode} ${Date.now() - started}ms`);
  }
}).listen(PORT, HOST, () => {
  // The demo graduate starts with her sample project already checked, so her dashboard is full on first sign-in.
  const aina = db.users.get("u_cand_demo");
  if (aina?.profile.github) runEvidence(aina.profile.github, [], "seed").then((ev) => { aina.profile.evidence = { ...ev, checkedAt: new Date().toISOString() }; }).catch(() => {});
  console.log(`BuktiKerja demo on http://${HOST}:${PORT}  AI: ${aiEnabled() ? "on" : "off (rule-based)"}  Demo accounts: ${DEMO ? "on" : "off"}`);
  keepAwake();
});

// Render's free plan sleeps after 15 minutes without outside visits, and waking takes about a minute.
// On Render (RENDER_EXTERNAL_URL is set by Render), visit our own public health URL every 10 minutes
// so the demo stays awake during the event only: until KEEP_AWAKE_UNTIL (default 10 pm MYT, 6 Dec 2026).
// After that the server sleeps as normal. Turn off early with KEEP_AWAKE=0.
function keepAwake() {
  const base = process.env.RENDER_EXTERNAL_URL;
  if (!base || process.env.KEEP_AWAKE === "0") return;
  const until = Date.parse(process.env.KEEP_AWAKE_UNTIL || "2026-12-06T22:00:00+08:00");
  if (!(until > Date.now())) return console.log("Keep-awake: off (past the end time)");
  const every = Math.max(60_000, Number(process.env.KEEP_AWAKE_MS) || 10 * 60_000);
  const timer = setInterval(() => {
    if (Date.now() >= until) { clearInterval(timer); return console.log("Keep-awake: stopped at the end time"); }
    fetch(new URL("/api/health", base), { signal: AbortSignal.timeout(15_000) }).catch(() => {});
  }, every);
  timer.unref();
  console.log(`Keep-awake: pinging ${base}/api/health every ${Math.round(every / 60_000)} min until ${new Date(until).toISOString()}`);
}
