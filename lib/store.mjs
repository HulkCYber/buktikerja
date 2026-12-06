// In-memory store with sample data. Resets when the server restarts. No database this weekend.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { suggestQuestions } from "./jobbuilder.mjs";

export const id = (n = 12) => randomBytes(n).toString("base64url");

export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pw, salt, 64).toString("hex")}`;
}
export function checkPassword(pw, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const a = scryptSync(pw, Buffer.from(salt, "hex"), 64);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const db = { users: new Map(), jobs: new Map(), applications: new Map(), sessions: new Map() };

// ---------- sessions ----------
const SESSION_MS = 8 * 60 * 60 * 1000;
export function createSession(userId) {
  const sid = id(32);
  db.sessions.set(sid, { userId, expires: Date.now() + SESSION_MS });
  return sid;
}
export function getSessionUser(sid) {
  const s = sid && db.sessions.get(sid);
  if (!s) return null;
  if (s.expires < Date.now()) { db.sessions.delete(sid); return null; }
  return db.users.get(s.userId) || null;
}
export const endSession = (sid) => db.sessions.delete(sid);

// Fields any screen may show about a user. Email is shown only to the user themself.
export function publicUser(u, self = false) {
  const out = { id: u.id, role: u.role, name: u.name, company: u.company || null, sample: Boolean(u.sample), onboarded: u.onboarded };
  if (u.role === "candidate") out.profile = { type: u.profile.type, github: u.profile.github || null, headline: u.profile.headline || "", evidence: u.profile.evidence || null, certs: u.profile.certs || [] };
  if (self) { out.email = u.email; out.stats = u.stats || null; }
  return out;
}

// ---------- seed ----------
function seed() {
  const farah = { id: "u_sme_demo", role: "sme", sample: true, name: "Farah (sample HR officer)", email: "farah@sample.test", company: "Contoh Retail Sdn Bhd (sample)", password: null, onboarded: false, stats: null };
  const nadia = { id: "u_sme_demo2", role: "sme", sample: true, name: "Nadia (sample)", email: "nadia@sample.test", company: "Contoh Logistik (sample)", password: null, onboarded: true };
  const aina = { id: "u_cand_demo", role: "candidate", sample: true, name: "Aina (sample graduate)", email: "aina@sample.test", password: null, onboarded: false,
    profile: { type: "fresh", github: "sample:kedai-tasks", headline: "Computer Science graduate, 2026. Built a task tracker for a family kedai.", certs: ["az-900"] },
    stats: { views: 14, shares: 3, note: "Sample numbers for the demo account" } };
  const daniel = { id: "u_cand_demo2", role: "candidate", sample: true, name: "Daniel (sample career switcher)", email: "daniel@sample.test", password: null, onboarded: true,
    profile: { type: "switcher", github: null, headline: "Ex-retail supervisor learning web development.", certs: ["google-it"] }, stats: { views: 4, shares: 1 } };
  const mei = { id: "u_cand_demo3", role: "candidate", sample: true, name: "Mei Ling (sample student)", email: "mei@sample.test", password: null, onboarded: true,
    profile: { type: "student", github: null, headline: "Final-year IT student, built a canteen pre-order app.", certs: ["fcc-fe"] } };
  const arjun = { id: "u_cand_demo4", role: "candidate", sample: true, name: "Arjun (sample graduate)", email: "arjun@sample.test", password: null, onboarded: true,
    profile: { type: "fresh", github: null, headline: "Software engineering graduate, interested in cloud.", certs: ["aws-ccp"] } };
  for (const u of [farah, nadia, aina, daniel, mei, arjun]) db.users.set(u.id, u);
  // More sample job seekers (no applications) so employers see realistic certificate counts. All fictional.
  const pool = [
    ["Siti", "fresh", ["google-da"]], ["Kumar", "switcher", ["aws-ccp", "comptia-a"]], ["Wei Jie", "student", []], ["Nurul", "fresh", ["az-900", "pl-300"]],
    ["Hafiz", "fresh", []], ["Priya", "student", ["fcc-fe", "fcc-be"]], ["Jason", "switcher", ["security-plus", "pjpt"]], ["Farid", "fresh", ["gcp-cdl"]],
  ];
  pool.forEach(([n, type, certs], i) => db.users.set(`u_pool_${i}`, { id: `u_pool_${i}`, role: "candidate", sample: true, name: `${n} (sample)`, email: `pool${i}@sample.test`, password: null, onboarded: true, profile: { type, github: null, headline: "", certs } }));

  const job1 = {
    id: "j_demo_web", smeId: farah.id, company: farah.company, status: "open", createdAt: "2026-12-04",
    title: "Junior Web Developer", level: "fresh", location: "Petaling Jaya", mode: "Hybrid", payMin: 3000, payMax: 3800,
    summary: "Build and look after our online ordering website and connect it to our stock system.",
    responsibilities: ["Add features to the ordering website", "Build small web APIs that read and update stock", "Fix bugs reported by our outlets", "Write simple tests for the code you change"],
    must: ["Build web pages with JavaScript (React or similar)", "Build a simple web API (Node.js, PHP or Python)", "Read and write data with SQL"],
    nice: ["Automated tests", "Git and GitHub", "Docker basics"],
    skills: ["web-api", "database", "react", "testing"],
  };
  job1.questions = suggestQuestions({ skills: job1.skills, location: job1.location, mode: job1.mode });
  const job2 = {
    id: "j_demo_data", smeId: nadia.id, company: nadia.company, status: "open", createdAt: "2026-12-03",
    title: "Data Analyst Intern", level: "intern", location: "Shah Alam", mode: "On site", payMin: 1200, payMax: 1500,
    summary: "Turn delivery data into weekly reports our managers can act on.",
    responsibilities: ["Clean delivery and fuel data", "Build a weekly dashboard", "Explain trends to managers in plain words"],
    must: ["Python with pandas, or advanced Excel", "Basic SQL"], nice: ["Power BI or Tableau"],
    skills: ["data-analysis", "database"],
    certs: [{ id: "google-da", required: false }],
  };
  job2.questions = suggestQuestions({ skills: job2.skills, location: job2.location, mode: job2.mode });
  const job3 = {
    id: "j_demo_cloud", smeId: farah.id, company: farah.company, status: "open", createdAt: "2026-12-05",
    title: "IT Support and Cloud Executive", level: "fresh", location: "Petaling Jaya", mode: "On site", payMin: 2800, payMax: 3500,
    summary: "Keep our outlets' systems, staff accounts and cloud services running safely.",
    responsibilities: ["Set up and support laptops, POS and staff accounts", "Look after our cloud hosting and backups", "Reset access safely when staff join or leave", "Package and deploy small app updates"],
    must: ["One cloud provider (AWS, Azure or GCP)", "Login and password security basics", "Explain fixes clearly to outlet staff"],
    nice: ["Docker basics", "CompTIA A+ or similar"],
    skills: ["devops", "auth-security"],
    certs: [{ id: "aws-ccp", required: true }, { id: "comptia-a", required: false }],
  };
  job3.questions = suggestQuestions({ skills: job3.skills, location: job3.location, mode: job3.mode });
  const job4 = {
    id: "j_demo_mobile", smeId: nadia.id, company: nadia.company, status: "open", createdAt: "2026-12-02",
    title: "Junior Mobile App Developer", level: "fresh", location: "Shah Alam", mode: "Hybrid", payMin: 3200, payMax: 4000,
    summary: "Build the driver app our delivery team uses every day.",
    responsibilities: ["Build app screens from designs", "Connect the app to our delivery API", "Test on Android phones used by drivers"],
    must: ["Build a mobile app with Flutter, React Native or Kotlin", "Call a web API and show the results", "Use Git"],
    nice: ["Automated tests", "Publishing to Google Play"],
    skills: ["mobile", "web-api", "testing"],
    certs: [],
  };
  job4.questions = suggestQuestions({ skills: job4.skills, location: job4.location, mode: job4.mode });
  job1.certs = [];
  for (const j of [job1, job2, job3, job4]) db.jobs.set(j.id, j);

  // Daniel applied to job1 already (sample). Aina's application is left for the live demo.
  const answers = {};
  for (const q of job1.questions) {
    if (q.type === "yesno") answers[q.id] = "yes";
    else if (q.type === "mcq") answers[q.id] = q.skill === "web-api" ? q.answer : (q.answer + 1) % q.options.length;
    else if (q.type === "text") answers[q.id] = "I am finishing an online web development course and built a small to-do list page.";
  }
  const app = { id: "a_demo_daniel", jobId: job1.id, candidateId: daniel.id, answers, github: null, status: "new", createdAt: "2026-12-05" };
  app.result = scoreApplication(job1, app);
  db.applications.set(app.id, app);

  // More sample applicants so the employer dashboard has a real pipeline. `right` = quiz answers correct.
  const sampleApp = (aid, job, cand, status, date, right, text) => {
    const ans = {};
    job.questions.forEach((q, i) => {
      if (q.type === "yesno") ans[q.id] = "yes";
      else if (q.type === "mcq") ans[q.id] = i % 4 < right ? q.answer : (q.answer + 1) % q.options.length;
      else if (q.type === "text") ans[q.id] = text;
    });
    const a = { id: aid, jobId: job.id, candidateId: cand.id, answers: ans, github: null, status, createdAt: date };
    a.result = scoreApplication(job, a);
    db.applications.set(a.id, a);
  };
  sampleApp("a_demo_mei", job1, mei, "shortlisted", "2026-12-05", 4, "A canteen pre-order web app in React with a small Express API, used by my faculty for one semester.");
  sampleApp("a_demo_arjun", job1, arjun, "interview", "2026-12-04", 3, "A URL shortener with Node.js and PostgreSQL, deployed with Docker.");
  sampleApp("a_demo_arjun2", job3, arjun, "new", "2026-12-05", 4, "Moved my final-year project to AWS with automatic backups.");
  sampleApp("a_demo_daniel2", job3, daniel, "new", "2026-12-06", 2, "I set up the POS and Wi-Fi for my previous shop.");

  // ---------- more sample jobs and applicants (all fictional) ----------
  // Two more sample employers so job seekers see AI, data, security, software and IT roles.
  const hana = { id: "u_sme_demo3", role: "sme", sample: true, name: "Hana (sample)", email: "hana@sample.test", company: "Contoh Analitik Sdn Bhd (sample)", password: null, onboarded: true };
  const zul = { id: "u_sme_demo4", role: "sme", sample: true, name: "Zul (sample)", email: "zul@sample.test", company: "Contoh Digital Sdn Bhd (sample)", password: null, onboarded: true };
  db.users.set(hana.id, hana); db.users.set(zul.id, zul);
  const mkJob = (j) => { j.status = "open"; j.questions = suggestQuestions({ skills: j.skills, location: j.location, mode: j.mode }); db.jobs.set(j.id, j); return j; };
  const jobAI = mkJob({ id: "j_demo_ai", smeId: hana.id, company: hana.company, createdAt: "2026-12-05",
    title: "Junior AI Engineer", level: "fresh", location: "Cyberjaya", mode: "Hybrid", payMin: 4000, payMax: 5000,
    summary: "Build and test small machine-learning features for our clients' customer-service tools.",
    responsibilities: ["Prepare and label training data", "Train and compare simple models", "Serve a model behind a small web API", "Write down how well each model works"],
    must: ["Machine learning with Python (scikit-learn or similar)", "Data cleaning with pandas", "Build a simple web API"], nice: ["Automated tests", "Docker basics"],
    skills: ["machine-learning", "data-analysis", "web-api"], certs: [{ id: "aws-aip", required: false }] });
  const jobDE = mkJob({ id: "j_demo_dataeng", smeId: hana.id, company: hana.company, createdAt: "2026-12-04",
    title: "Junior Data Engineer", level: "fresh", location: "Kuala Lumpur", mode: "Hybrid", payMin: 3800, payMax: 4800,
    summary: "Move sales and stock data into one clean database that our analysts trust.",
    responsibilities: ["Write scripts that load data every night", "Design simple database tables", "Check data for gaps and duplicates", "Package jobs so they run the same everywhere"],
    must: ["SQL and database design", "Python for data work", "Containers or scheduled jobs"], nice: ["Power BI"],
    skills: ["database", "data-analysis", "devops"], certs: [{ id: "pl-300", required: false }, { id: "ibm-ds", required: false }] });
  const jobSec = mkJob({ id: "j_demo_security", smeId: zul.id, company: zul.company, createdAt: "2026-12-05",
    title: "Junior Cybersecurity Analyst", level: "fresh", location: "Bayan Lepas, Penang", mode: "On site", payMin: 3500, payMax: 4500,
    summary: "Help keep our customers' web apps and staff accounts safe.",
    responsibilities: ["Review logins, passwords and access rights", "Check web forms for unsafe input", "Help set up secure deployments", "Write short, clear incident notes"],
    must: ["Login and password security", "Input validation and common web attacks", "Linux and deployment basics"], nice: ["CTF experience"],
    skills: ["auth-security", "validation", "devops"], certs: [{ id: "security-plus", required: false }, { id: "thm-sal1", required: false }] });
  const jobSW = mkJob({ id: "j_demo_software", smeId: zul.id, company: zul.company, createdAt: "2026-12-03",
    title: "Graduate Software Engineer", level: "fresh", location: "Johor Bahru", mode: "Hybrid", payMin: 3800, payMax: 4800,
    summary: "Build features for a booking app used by clinics and salons.",
    responsibilities: ["Build screens and the APIs behind them", "Write tests for the code you change", "Check user input on every form", "Review teammates' code"],
    must: ["Build a web API", "Build user interfaces (React or similar)", "Automated tests"], nice: ["Docker basics"],
    skills: ["web-api", "react", "testing", "validation"], certs: [{ id: "fcc-be", required: false }] });
  const jobIT = mkJob({ id: "j_demo_it", smeId: zul.id, company: zul.company, createdAt: "2026-12-06",
    title: "IT Executive (Helpdesk)", level: "fresh", location: "Kota Kinabalu, Sabah", mode: "On site", payMin: 2800, payMax: 3400,
    summary: "Be the first person staff call when something stops working.",
    responsibilities: ["Set up laptops, phones and staff accounts", "Reset passwords safely", "Keep backups and updates running", "Explain fixes in plain words"],
    must: ["Login and password security basics", "Basic cloud or server setup", "Clear communication with non-technical staff"], nice: ["CompTIA A+ or Google IT Support"],
    skills: ["auth-security", "devops"], certs: [{ id: "comptia-a", required: false }, { id: "google-it", required: false }] });

  // Sample applicants from different backgrounds: diploma, TVET, degree, students and career switchers.
  const people = [
    ["u_cand_s1", "Amirul (sample diploma graduate)", "fresh", "Diploma in IT from a polytechnic. Built a helpdesk ticket tracker for my college.", ["google-it"]],
    ["u_cand_s2", "Kavitha (sample career switcher)", "switcher", "Former accounts executive. Automated monthly finance reports with Python and SQL.", ["google-da"]],
    ["u_cand_s3", "Jia Hui (sample student)", "student", "Final-year Data Science student. Kaggle notebooks on sales forecasting.", ["ibm-ds"]],
    ["u_cand_s4", "Syafiq (sample TVET graduate)", "fresh", "TVET certificate in computer networking. Runs a small home lab with Linux servers.", ["comptia-a", "thm-sal1"]],
    ["u_cand_s5", "Grace (sample returner)", "switcher", "Back in tech after a five-year career break. Previously a software tester.", ["fcc-fe"]],
    ["u_cand_s6", "Faiz (sample graduate)", "fresh", "Mechanical engineering graduate moving into data. Built a sensor dashboard for my final-year project.", ["pl-300"]],
    ["u_cand_s7", "Wei Ming (sample student)", "student", "Software engineering student. Contributes small fixes to open-source projects.", ["fcc-be"]],
    ["u_cand_s8", "Izzati (sample graduate)", "fresh", "Cybersecurity degree. Plays in student CTF competitions.", ["isc2-cc", "ejpt"]],
    ["u_cand_s9", "Rajesh (sample career switcher)", "switcher", "Former bank operations officer. Studying for Security+.", ["comptia-a", "google-it"]],
    ["u_cand_s10", "Chloe (sample graduate)", "fresh", "Mathematics graduate. Built a model that predicts bus delays from open data.", ["aws-aip", "ai-900"]],
  ];
  const P = {};
  for (const [uid, name, type, headline, certs] of people) {
    const u = { id: uid, role: "candidate", sample: true, name, email: `${uid.slice(7)}@sample.test`, password: null, onboarded: true, profile: { type, github: null, headline, certs } };
    db.users.set(uid, u); P[uid.slice(7)] = u;
  }
  const apps = [
    [jobAI, "s10", "shortlisted", "2026-12-05", 4, "A bus-delay prediction model with scikit-learn, served through a small Flask API."],
    [jobAI, "s3", "new", "2026-12-06", 3, "Sales forecasting notebooks in pandas, comparing three models."],
    [jobAI, "s6", "not_progressing", "2026-12-05", 1, "A sensor dashboard for my final-year project."],
    [jobDE, "s2", "interview", "2026-12-04", 4, "Nightly Python scripts that load finance data into PostgreSQL."],
    [jobDE, "s6", "new", "2026-12-05", 3, "Cleaned sensor data and loaded it into a SQL database."],
    [jobSec, "s8", "interview", "2026-12-05", 4, "CTF write-ups on SQL injection and broken login flows."],
    [jobSec, "s9", "new", "2026-12-06", 2, "Home lab with a firewall and password manager rollout for my family business."],
    [jobSec, "s4", "shortlisted", "2026-12-05", 3, "Hardened Linux servers in my home lab and set up backups."],
    [jobSW, "s7", "shortlisted", "2026-12-04", 4, "Merged pull requests to two open-source JavaScript libraries, with tests."],
    [jobSW, "s5", "new", "2026-12-06", 3, "Rebuilt a recipe app in React with a Node.js API while returning to tech."],
    [jobIT, "s1", "interview", "2026-12-06", 3, "Helpdesk ticket tracker used by my college's IT office."],
    [jobIT, "s4", "new", "2026-12-06", 4, "Set up user accounts, backups and updates for a small office."],
    [job1, "s7", "new", "2026-12-05", 3, "A to-do API with Express and SQLite, plus Jest tests."],
    [job1, "s5", "not_progressing", "2026-12-04", 1, "Manual testing for an online shop."],
    [job3, "s1", "shortlisted", "2026-12-05", 3, "Set up laptops and accounts for my college's IT office."],
    [job3, "s9", "new", "2026-12-06", 3, "Moved my family business's files to cloud storage with backups."],
  ];
  apps.forEach(([job, who, status, date, right, text], i) => sampleApp(`a_demo_s${i + 1}`, job, P[who], status, date, right, text));
}

export function scoreApplication(job, app) {
  let mcqTotal = 0, mcqCorrect = 0;
  const flags = [];
  for (const q of job.questions) {
    const a = app.answers[q.id];
    if (q.type === "mcq") { mcqTotal++; if (Number(a) === q.answer) mcqCorrect++; }
    if (q.type === "yesno" && q.knockout && a !== "yes") flags.push(`Answered "no" to: ${q.text}`);
  }
  return { mcqTotal, mcqCorrect, flags };
}

seed();
