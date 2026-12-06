// SME job builder: from "what we are looking for" in plain words to a draft job ad,
// a pay reference band, requirements and screening questions. Rule-based; AI optional.
import { readFileSync } from "node:fs";
import { SKILL_BY_ID } from "./skills.mjs";
import { ROLE_CERTS, certTracks } from "./learning.mjs";

const WAGES = JSON.parse(readFileSync(new URL("../public/data/dosm-wages.json", import.meta.url), "utf8"));

export const ROLES = {
  web: {
    words: ["website", "web", "online ordering", "e-commerce", "ecommerce", "online shop", "portal", "booking system", "full stack", "frontend", "backend"],
    title: { intern: "Web Developer Intern", fresh: "Junior Web Developer", mid: "Web Developer", senior: "Senior Web Developer" },
    summary: "Build and look after our web applications.",
    responsibilities: ["Add features to our website or web app", "Build small web APIs that read and update data", "Fix bugs reported by users", "Write simple tests for the code you change"],
    must: ["Build web pages with JavaScript (React or similar)", "Build a simple web API (Node.js, PHP or Python)", "Read and write data with SQL"],
    nice: ["Automated tests", "Git and GitHub", "Docker basics"],
    skills: ["web-api", "database", "react", "testing"],
  },
  mobile: {
    words: ["mobile", "app", "android", "ios", "iphone", "flutter", "react native"],
    title: { intern: "Mobile App Developer Intern", fresh: "Junior Mobile App Developer", mid: "Mobile App Developer", senior: "Senior Mobile App Developer" },
    summary: "Build and improve our mobile app for customers or staff.",
    responsibilities: ["Build app screens from designs", "Connect the app to our web API", "Test on Android and iPhone", "Publish updates to the app stores with the team"],
    must: ["Build a mobile app with Flutter, React Native, Kotlin or Swift", "Call a web API and show the results", "Use Git"],
    nice: ["Publishing to Google Play or the App Store", "Automated tests"],
    skills: ["mobile", "web-api", "testing"],
  },
  data: {
    words: ["data", "report", "reports", "dashboard", "excel", "analysis", "analyse", "analyze", "sales figures", "power bi", "tableau", "forecast"],
    title: { intern: "Data Analyst Intern", fresh: "Junior Data Analyst", mid: "Data Analyst", senior: "Senior Data Analyst" },
    summary: "Turn our business data into reports and dashboards that managers act on.",
    responsibilities: ["Clean and combine data from our systems", "Build weekly reports and dashboards", "Explain trends to managers in plain words"],
    must: ["Python with pandas, or advanced Excel", "Basic SQL", "Explain numbers clearly to non-technical staff"],
    nice: ["Power BI or Tableau", "Basic statistics"],
    skills: ["data-analysis", "database"],
  },
  ai: {
    words: ["ai", "artificial intelligence", "machine learning", "chatbot", "predict", "prediction", "recommendation", "llm", "gpt", "computer vision"],
    title: { intern: "AI Intern", fresh: "Junior AI / Machine Learning Engineer", mid: "AI / Machine Learning Engineer", senior: "Senior AI / Machine Learning Engineer" },
    summary: "Build and test AI features that solve real problems in our business.",
    responsibilities: ["Prepare and check training or evaluation data", "Build and test models or AI features", "Measure results honestly before release", "Put a working feature behind a simple API"],
    must: ["Python", "Train and evaluate a model (scikit-learn, PyTorch or similar), or build on an AI API", "Explain how you measured whether it works"],
    nice: ["Building a web API", "Data cleaning with pandas"],
    skills: ["machine-learning", "data-analysis", "web-api"],
  },
  security: {
    words: ["security", "cybersecurity", "cyber", "hack", "hacked", "phishing", "firewall", "pdpa", "breach", "penetration", "soc", "vulnerability"],
    title: { intern: "Cybersecurity Intern", fresh: "Junior Cybersecurity Analyst", mid: "Cybersecurity Analyst", senior: "Senior Cybersecurity Analyst" },
    summary: "Help keep our systems, staff accounts and customer data safe.",
    responsibilities: ["Review logins, access and passwords across our systems", "Check our web apps against the OWASP Top 10", "Train staff to spot phishing", "Help write our breach response steps"],
    must: ["Understand login security (hashing, tokens, MFA)", "Know the OWASP Top 10", "Write clear findings for non-technical managers"],
    nice: ["Scripting in Python or Bash", "Cloud basics"],
    skills: ["auth-security", "validation", "devops"],
  },
  devops: {
    words: ["server", "servers", "cloud", "deploy", "deployment", "aws", "azure", "hosting", "uptime", "devops", "infrastructure"],
    title: { intern: "Cloud / DevOps Intern", fresh: "Junior Cloud / DevOps Engineer", mid: "Cloud / DevOps Engineer", senior: "Senior Cloud / DevOps Engineer" },
    summary: "Keep our apps running, deploy changes safely and control cloud costs.",
    responsibilities: ["Package apps with Docker", "Set up automatic tests and deploys", "Watch uptime and fix issues", "Keep secrets and access under control"],
    must: ["Docker", "One cloud provider (AWS, Azure or GCP)", "Linux command line"],
    nice: ["CI/CD pipelines", "Infrastructure as code"],
    skills: ["devops", "testing"],
  },
};

export const LEVEL_LABEL = { intern: "Intern", fresh: "Fresh graduate / junior", mid: "Mid-level", senior: "Senior" };

// Pay reference band built only from DOSM 2025 medians (all employees, all ages). Shown with its basis.
export function payBand(level) {
  const o = WAGES.occupation, s = WAGES.skill;
  const bands = {
    intern: { min: null, max: null, basis: "Internship allowances are not covered by DOSM wage data. Many companies pay a monthly allowance; check your university's guidelines." },
    fresh: { min: s.semi_skilled.median, max: s.skilled.median, basis: `From the semi-skilled median (RM${s.semi_skilled.median.toLocaleString()}) to the skilled median (RM${s.skilled.median.toLocaleString()}). Below the lower end, degree-level hires are hard to keep.` },
    mid: { min: s.skilled.median, max: o.professionals.median, basis: `From the skilled median (RM${s.skilled.median.toLocaleString()}) to the Professionals median (RM${o.professionals.median.toLocaleString()}).` },
    senior: { min: o.professionals.median, max: null, basis: `From the Professionals median (RM${o.professionals.median.toLocaleString()}) upwards; the Managers median is RM${o.managers.median.toLocaleString()}.` },
  };
  return { ...bands[level], source: `DOSM Salaries and Wages ${WAGES.year} data (OpenDOSM), all employees of all ages` };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text, w) => new RegExp(`(^|[^a-z0-9])${escapeRe(w)}(?![a-z0-9])`, "i").test(text);

export function suggestJob({ need = "", level = "fresh", location = "", mode = "On site" }) {
  const text = String(need).slice(0, 4000);
  const scores = Object.entries(ROLES).map(([key, r]) => [key, r.words.filter((w) => has(text, w)).length]);
  scores.sort((a, b) => b[1] - a[1]);
  const key = scores[0][1] > 0 ? scores[0][0] : "web";
  const role = ROLES[key];
  // Extra skills named in the text from other families
  const extra = scores.filter(([k, n]) => k !== key && n > 0).flatMap(([k]) => ROLES[k].skills.slice(0, 1));
  const skills = [...new Set([...role.skills, ...extra])].slice(0, 5);

  const money = [...text.matchAll(/rm\s?(\d{1,3}(?:,\d{3})+|\d{3,6})(?:\s*(?:-|to)\s*(?:rm\s?)?(\d{1,3}(?:,\d{3})+|\d{3,6}))?/gi)];
  const budget = money.length ? { min: Number(money[0][1].replace(/,/g, "")), max: Number((money[0][2] || money[0][1]).replace(/,/g, "")) } : null;
  const band = payBand(level);
  let payMin = budget?.min ?? band.min, payMax = budget?.max ?? band.max;
  let payNote = budget ? "Taken from your budget." : "Suggested from the DOSM reference band. Adjust to your budget.";
  if (budget && band.min && budget.max < band.min) payNote = `Your budget is below the reference band (from RM${band.min.toLocaleString()}). Expect fewer and less experienced applicants, or raise it.`;
  if (payMax && payMin && payMax < payMin) payMax = payMin;

  return {
    role: key,
    title: role.title[level] || role.title.fresh,
    level, location: String(location).slice(0, 80), mode,
    summary: role.summary,
    responsibilities: role.responsibilities,
    must: role.must,
    nice: role.nice,
    skills,
    certs: (ROLE_CERTS[key] || []).map((id) => ({ id, required: false })),
    certTracks: certTracks(key, level),
    payMin: payMin || null, payMax: payMax || null, payNote, band,
    questions: suggestQuestions({ skills, location, mode }),
    tips: [
      "We do not ask for years of experience. We ask for things the person can show.",
      "Keep must-haves to 3 or 4. Every extra one removes good applicants.",
      "List certificates as nice to have for junior roles, and accept equivalents.",
    ],
  };
}

// ---------- screening questions ----------
// Two multiple-choice questions per skill. `answer` is the index of the correct option.
export const MCQ = {
  "web-api": [
    { text: "A web API receives a request with a required field missing. What should it usually send back?", options: ["200 OK with empty data", "400 Bad Request with a clear message", "500 Internal Server Error", "A redirect to the home page"], answer: 1 },
    { text: "Which HTTP method is normally used to create a new record?", options: ["GET", "POST", "DELETE", "HEAD"], answer: 1 },
  ],
  database: [
    { text: "Why should values be passed to SQL as parameters (for example $1 or ?) instead of being joined into the SQL text?", options: ["It makes every query faster", "It prevents SQL injection", "Databases require it", "It compresses the data"], answer: 1 },
    { text: "Which SQL statement returns rows from a table?", options: ["INSERT", "SELECT", "DROP", "GRANT"], answer: 1 },
  ],
  testing: [
    { text: "What is the main purpose of an automated unit test?", options: ["Check a small piece of code still works every time the code changes", "Make the app run faster", "Replace code reviews", "Count website visitors"], answer: 0 },
    { text: "A test still passes after you delete the code it is meant to test. What does that suggest?", options: ["The test is good", "The test is not checking anything useful", "The code was perfect", "The computer is too slow"], answer: 1 },
  ],
  "auth-security": [
    { text: "How should a website store user passwords?", options: ["As plain text so support staff can read them", "Encrypted with a key written in the code", "Hashed with a slow algorithm such as bcrypt or argon2", "In the browser's local storage"], answer: 2 },
    { text: "Where should the API key for a payment service be kept?", options: ["In the front-end JavaScript", "In server environment variables or a secrets manager", "In the project README", "In the same table as user names"], answer: 1 },
  ],
  react: [
    { text: "In React, what does useState do?", options: ["Keeps a value that re-draws the component when it changes", "Sends data to the server", "Adds CSS styles", "Creates a database table"], answer: 0 },
    { text: "Why does each item in a React list need a key?", options: ["To encrypt it", "So React can tell which items changed", "To sort the list", "Only for styling"], answer: 1 },
  ],
  "data-analysis": [
    { text: "In pandas, what does df.groupby('state')['sales'].sum() give you?", options: ["Total sales for each state", "The number of states", "Sales sorted by state", "The first sale in each state"], answer: 0 },
    { text: "A column has some missing values. What is a sensible first step?", options: ["Delete the whole dataset", "Check how many are missing and why, then decide to fill or drop them", "Replace them all with 0 without checking", "Ignore them"], answer: 1 },
  ],
  "machine-learning": [
    { text: "Why keep a test set that the model never trains on?", options: ["To train faster", "To see how the model does on new data", "To make the file smaller", "Python requires it"], answer: 1 },
    { text: "A model scores 99% on training data but 60% on new data. This is most likely:", options: ["Underfitting", "Overfitting", "A perfect model", "A typing error"], answer: 1 },
  ],
  devops: [
    { text: "What does a Dockerfile describe?", options: ["How to build a container image for the app", "The app's screens", "The database tables", "The company org chart"], answer: 0 },
    { text: "What is CI/CD mainly for?", options: ["Testing and releasing code changes automatically", "Designing logos", "Writing job ads", "Storing passwords"], answer: 0 },
  ],
  validation: [
    { text: "A form asks for a phone number. Where must the input be checked?", options: ["Only in the browser", "On the server, and optionally in the browser too", "Nowhere", "Only in the database"], answer: 1 },
    { text: "What is the safest way to show text a user typed on a web page?", options: ["Insert it as HTML", "Insert it as plain, escaped text", "Run it with eval()", "Put it inside a script tag"], answer: 1 },
  ],
  mobile: [
    { text: "Why should a network call not run on the app's main (UI) thread?", options: ["It would freeze the screen", "It saves storage", "App stores forbid networks", "It makes images sharper"], answer: 0 },
    { text: "Where should a mobile app keep a login token?", options: ["In a plain text file", "In the platform's secure storage (Keychain or Keystore)", "Inside the app's source code", "In the photo gallery"], answer: 1 },
  ],
};

export function suggestQuestions({ skills = [], location = "", mode = "" }) {
  const qs = [];
  let n = 0;
  const qid = () => `q${++n}`;
  qs.push({ id: qid(), type: "yesno", text: "Do you have the right to work in Malaysia?", knockout: true, include: true });
  if (mode && mode !== "Remote" && location) qs.push({ id: qid(), type: "yesno", text: `Can you work ${mode === "Hybrid" ? "partly" : "fully"} on site in ${location}?`, knockout: true, include: true });
  for (const s of skills.slice(0, 4)) {
    const bank = MCQ[s] || [];
    if (bank[0]) qs.push({ id: qid(), type: "mcq", skill: s, skillName: SKILL_BY_ID[s]?.name || s, ...bank[0], include: true });
    if (bank[1] && skills.length <= 2) qs.push({ id: qid(), type: "mcq", skill: s, skillName: SKILL_BY_ID[s]?.name || s, ...bank[1], include: true });
  }
  qs.push({ id: qid(), type: "text", text: "Tell us about one project you built. What was your part, and what would you do differently?", include: true });
  qs.push({ id: qid(), type: "github", text: "Link to a project you built (public GitHub)", include: true });
  return qs;
}

// Validate questions an SME edited in the app before saving.
export function cleanQuestions(list) {
  const out = [];
  let n = 0;
  for (const q of (Array.isArray(list) ? list : []).slice(0, 15)) {
    if (!q || q.include === false) continue;
    const text = String(q.text || "").trim().slice(0, 300);
    if (!text) continue;
    const base = { id: `q${++n}`, text };
    if (q.type === "yesno") out.push({ ...base, type: "yesno", knockout: Boolean(q.knockout) });
    else if (q.type === "mcq" && Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 5 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)
      out.push({ ...base, type: "mcq", skill: SKILL_BY_ID[q.skill] ? q.skill : null, skillName: SKILL_BY_ID[q.skill]?.name || "Custom", options: q.options.map((o) => String(o).slice(0, 160)), answer: q.answer });
    else if (q.type === "text") out.push({ ...base, type: "text" });
    else if (q.type === "github") out.push({ ...base, type: "github" });
  }
  return out;
}
