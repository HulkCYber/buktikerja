// Learning plan data: for every skill, a project that would prove it and free resources to learn it,
// plus a catalogue of certifications with official links and equivalents.
// Links go to the official provider or well-known free course pages. Prices and exam versions change,
// so the app never shows prices and tells users to check the provider page before paying.

export const RESOURCES = {
  "web-api": {
    project: "Build a small REST API for a shop's stock list: list, add and update items, with clear error codes.",
    proves: "Routes for GET and POST, input checks, and 400 / 404 responses in your own code.",
    hours: "10 to 15 hours",
    links: [
      { title: "Back End Development and APIs", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/back-end-development-and-apis/", kind: "Course", free: true },
      { title: "Express and Node.js tutorial", provider: "MDN Web Docs", url: "https://developer.mozilla.org/en-US/docs/Learn/Server-side/Express_Nodejs", kind: "Tutorial", free: true },
      { title: "Routing guide", provider: "Express", url: "https://expressjs.com/en/guide/routing.html", kind: "Docs", free: true },
    ],
  },
  database: {
    project: "Store your API's data in PostgreSQL or SQLite with parameterised queries, and add one report query (for example the top 5 items sold this week).",
    proves: "SQL queries in your code that pass values separately from the SQL text.",
    hours: "6 to 10 hours",
    links: [
      { title: "Interactive SQL lessons", provider: "SQLBolt", url: "https://sqlbolt.com/", kind: "Practice", free: true },
      { title: "PostgreSQL tutorial", provider: "PostgreSQL", url: "https://www.postgresql.org/docs/current/tutorial.html", kind: "Docs", free: true },
      { title: "Parameterised queries", provider: "node-postgres", url: "https://node-postgres.com/features/queries", kind: "Docs", free: true },
    ],
  },
  testing: {
    project: "Add five automated tests to your API: one success, one bad input, one not found, one login failure, one database case. Run them on every push.",
    proves: "Test files that call your code and check the results.",
    hours: "4 to 6 hours",
    links: [
      { title: "Getting started with Jest", provider: "Jest", url: "https://jestjs.io/docs/getting-started", kind: "Docs", free: true },
      { title: "Get started with pytest", provider: "pytest", url: "https://docs.pytest.org/en/stable/getting-started.html", kind: "Docs", free: true },
      { title: "GitHub Actions documentation", provider: "GitHub", url: "https://docs.github.com/en/actions", kind: "Docs", free: true },
    ],
  },
  "auth-security": {
    project: "Add sign-up and login to your app: hash passwords with bcrypt or argon2, use sessions or tokens, and limit failed logins.",
    proves: "Password hashing and token or session code in your own project.",
    hours: "8 to 12 hours",
    links: [
      { title: "OWASP Top 10", provider: "OWASP", url: "https://owasp.org/Top10/", kind: "Guide", free: true },
      { title: "Password Storage Cheat Sheet", provider: "OWASP", url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html", kind: "Guide", free: true },
      { title: "Web Security Academy", provider: "PortSwigger", url: "https://portswigger.net/web-security", kind: "Practice", free: true },
    ],
  },
  react: {
    project: "Build a React screen for your API: list, add and filter items, with loading and error states.",
    proves: "Components with state and a call to your API.",
    hours: "10 to 15 hours",
    links: [
      { title: "Learn React", provider: "react.dev", url: "https://react.dev/learn", kind: "Docs", free: true },
      { title: "Full-stack JavaScript path", provider: "The Odin Project", url: "https://www.theodinproject.com/", kind: "Course", free: true },
      { title: "Front End Development Libraries", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/front-end-development-libraries/", kind: "Course", free: true },
    ],
  },
  "data-analysis": {
    project: "Analyse a public Malaysian dataset from OpenDOSM with pandas: clean it, chart three trends and write a one-page summary in plain words.",
    proves: "A notebook or script that loads, cleans and groups real data.",
    hours: "8 to 12 hours",
    links: [
      { title: "Pandas course", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/pandas", kind: "Course", free: true },
      { title: "Getting started with pandas", provider: "pandas", url: "https://pandas.pydata.org/docs/getting_started/index.html", kind: "Docs", free: true },
      { title: "Malaysian open data", provider: "OpenDOSM", url: "https://open.dosm.gov.my/", kind: "Data", free: true },
    ],
  },
  "machine-learning": {
    project: "Train and evaluate a simple model on a public dataset. Report accuracy on data the model never saw, and one case where it fails.",
    proves: "Training code, a train/test split and an evaluation metric.",
    hours: "12 to 20 hours",
    links: [
      { title: "Machine Learning Crash Course", provider: "Google", url: "https://developers.google.com/machine-learning/crash-course", kind: "Course", free: true },
      { title: "Intro to Machine Learning", provider: "Kaggle Learn", url: "https://www.kaggle.com/learn/intro-to-machine-learning", kind: "Course", free: true },
      { title: "Getting started", provider: "scikit-learn", url: "https://scikit-learn.org/stable/getting_started.html", kind: "Docs", free: true },
    ],
  },
  devops: {
    project: "Write a Dockerfile for your API, run your tests on every push with GitHub Actions, and deploy it to a free hosting tier.",
    proves: "A Dockerfile and a CI workflow file in your project.",
    hours: "6 to 10 hours",
    links: [
      { title: "Get started with Docker", provider: "Docker", url: "https://docs.docker.com/get-started/", kind: "Docs", free: true },
      { title: "GitHub Actions documentation", provider: "GitHub", url: "https://docs.github.com/en/actions", kind: "Docs", free: true },
      { title: "AWS Skill Builder", provider: "AWS", url: "https://skillbuilder.aws/", kind: "Course", free: true },
    ],
  },
  mobile: {
    project: "Build a three-screen mobile app that calls your API: a list, a detail page and an add form.",
    proves: "Mobile screens and an API call in Flutter, React Native, Kotlin or Swift.",
    hours: "15 to 20 hours",
    links: [
      { title: "Get started with Flutter", provider: "Flutter", url: "https://docs.flutter.dev/get-started", kind: "Docs", free: true },
      { title: "Android Basics with Compose", provider: "Android Developers", url: "https://developer.android.com/courses/android-basics-compose/course", kind: "Course", free: true },
      { title: "React Native docs", provider: "React Native", url: "https://reactnative.dev/docs/getting-started", kind: "Docs", free: true },
    ],
  },
  validation: {
    project: "Check every request body in your API with a schema (Zod or Pydantic) and return clear 400 errors.",
    proves: "Schema checks before your code uses user input.",
    hours: "3 to 5 hours",
    links: [
      { title: "Input Validation Cheat Sheet", provider: "OWASP", url: "https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html", kind: "Guide", free: true },
      { title: "Zod documentation", provider: "Zod", url: "https://zod.dev/", kind: "Docs", free: true },
      { title: "Pydantic documentation", provider: "Pydantic", url: "https://docs.pydantic.dev/latest/", kind: "Docs", free: true },
    ],
  },
};

// Certifications. `group` links equivalents: holding any certificate in the same group counts.
export const CERTS = {
  "aws-ccp": { name: "AWS Certified Cloud Practitioner", provider: "Amazon Web Services", url: "https://aws.amazon.com/certification/certified-cloud-practitioner/", group: "cloud", level: "Foundational", prep: "https://skillbuilder.aws/" },
  "az-900": { name: "Microsoft Azure Fundamentals (AZ-900)", provider: "Microsoft", url: "https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/", group: "cloud", level: "Foundational", prep: "https://learn.microsoft.com/en-us/training/" },
  "gcp-cdl": { name: "Google Cloud Digital Leader", provider: "Google Cloud", url: "https://cloud.google.com/learn/certification/cloud-digital-leader", group: "cloud", level: "Foundational" },
  "google-da": { name: "Google Data Analytics Professional Certificate", provider: "Google", url: "https://grow.google/certificates/data-analytics/", group: "data", level: "Entry" },
  "pl-300": { name: "Microsoft Power BI Data Analyst (PL-300)", provider: "Microsoft", url: "https://learn.microsoft.com/en-us/credentials/certifications/power-bi-data-analyst-associate/", group: "data", level: "Associate", prep: "https://learn.microsoft.com/en-us/training/" },
  "security-plus": { name: "CompTIA Security+", provider: "CompTIA", url: "https://www.comptia.org/certifications/security", group: "security", level: "Entry" },
  "isc2-cc": { name: "ISC2 Certified in Cybersecurity (CC)", provider: "ISC2", url: "https://www.isc2.org/certifications/cc", group: "security", level: "Entry" },
  "comptia-a": { name: "CompTIA A+", provider: "CompTIA", url: "https://www.comptia.org/certifications/a", group: "it-support", level: "Entry" },
  "google-it": { name: "Google IT Support Professional Certificate", provider: "Google", url: "https://grow.google/certificates/it-support/", group: "it-support", level: "Entry" },
  "meta-fe": { name: "Meta Front-End Developer Professional Certificate", provider: "Meta via Coursera", url: "https://www.coursera.org/professional-certificates/meta-front-end-developer", group: "frontend", level: "Entry" },
  "fcc-fe": { name: "freeCodeCamp Front End Development Libraries (free)", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/front-end-development-libraries/", group: "frontend", level: "Entry", free: true },
  "fcc-be": { name: "freeCodeCamp Back End Development and APIs (free)", provider: "freeCodeCamp", url: "https://www.freecodecamp.org/learn/back-end-development-and-apis/", group: "backend", level: "Entry", free: true },
  "meta-be": { name: "Meta Back-End Developer Professional Certificate", provider: "Meta via Coursera", url: "https://www.coursera.org/professional-certificates/meta-back-end-developer", group: "backend", level: "Entry" },
  "aws-aip": { name: "AWS Certified AI Practitioner", provider: "Amazon Web Services", url: "https://aws.amazon.com/certification/certified-ai-practitioner/", group: "ai", level: "Foundational", prep: "https://skillbuilder.aws/" },
  "cka": { name: "Certified Kubernetes Administrator (CKA)", provider: "The Linux Foundation", url: "https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/", group: "kubernetes", level: "Professional" },
  // Cybersecurity
  "google-cyber": { name: "Google Cybersecurity Professional Certificate", provider: "Google", url: "https://grow.google/certificates/cybersecurity/", group: "security", level: "Entry" },
  "ejpt": { name: "eLearnSecurity Junior Penetration Tester (eJPT)", provider: "INE Security", url: "https://ine.com/security/certifications/ejpt-certification", group: "pentest-jr", level: "Entry" },
  "pjpt": { name: "Practical Junior Penetration Tester (PJPT)", provider: "TCM Security", url: "https://certifications.tcm-sec.com/pjpt/", group: "pentest-jr", level: "Entry" },
  "thm-pt1": { name: "TryHackMe Junior Penetration Tester (PT1)", provider: "TryHackMe", url: "https://tryhackme.com/certification/junior-penetration-tester", group: "pentest-jr", level: "Entry" },
  "pentest-plus": { name: "CompTIA PenTest+", provider: "CompTIA", url: "https://www.comptia.org/en-us/certifications/pentest/", group: "pentest-jr", level: "Associate" },
  "ceh": { name: "Certified Ethical Hacker (CEH)", provider: "EC-Council", url: "https://www.eccouncil.org/train-certify/certified-ethical-hacker-ceh/", group: "pentest-jr", level: "Associate" },
  "oscp": { name: "OffSec Certified Professional (OSCP+)", provider: "OffSec", url: "https://www.offsec.com/courses/pen-200/", group: "pentest-pro", level: "Professional" },
  "htb-cpts": { name: "HTB Certified Penetration Testing Specialist (CPTS)", provider: "Hack The Box", url: "https://academy.hackthebox.com/preview/certifications/htb-certified-penetration-testing-specialist", group: "pentest-pro", level: "Professional" },
  "pnpt": { name: "Practical Network Penetration Tester (PNPT)", provider: "TCM Security", url: "https://certifications.tcm-sec.com/pnpt/", group: "pentest-pro", level: "Professional" },
  "cysa-plus": { name: "CompTIA Cybersecurity Analyst (CySA+)", provider: "CompTIA", url: "https://www.comptia.org/en-us/certifications/cybersecurity-analyst/", group: "soc", level: "Associate" },
  "thm-sal1": { name: "TryHackMe Security Analyst Level 1 (SAL1)", provider: "TryHackMe", url: "https://tryhackme.com/certification/security-analyst-level-1", group: "soc", level: "Entry" },
  "htb-cdsa": { name: "HTB Certified Defensive Security Analyst (CDSA)", provider: "Hack The Box", url: "https://academy.hackthebox.com/preview/certifications/htb-certified-defensive-security-analyst", group: "soc", level: "Associate" },
  // Data science
  "ibm-ds": { name: "IBM Data Science Professional Certificate", provider: "IBM via Coursera", url: "https://www.coursera.org/professional-certificates/ibm-data-science", group: "data-science", level: "Entry" },
  "google-ada": { name: "Google Advanced Data Analytics Certificate", provider: "Google", url: "https://grow.google/certificates/advanced-data-analytics/", group: "data-science", level: "Entry" },
  "dp-100": { name: "Microsoft Azure Data Scientist Associate (DP-100)", provider: "Microsoft", url: "https://learn.microsoft.com/en-us/credentials/certifications/azure-data-scientist/", group: "data-science", level: "Associate", prep: "https://learn.microsoft.com/en-us/training/" },
  // AI and machine learning
  "ai-900": { name: "Microsoft Azure AI Fundamentals (AI-900)", provider: "Microsoft", url: "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-fundamentals/", group: "ai", level: "Foundational", prep: "https://learn.microsoft.com/en-us/training/" },
  "gcp-genai": { name: "Google Cloud Generative AI Leader", provider: "Google Cloud", url: "https://cloud.google.com/learn/certification/generative-ai-leader", group: "ai", level: "Foundational" },
  "aws-mle": { name: "AWS Certified Machine Learning Engineer – Associate", provider: "Amazon Web Services", url: "https://aws.amazon.com/certification/certified-machine-learning-engineer-associate/", group: "ml-eng", level: "Associate", prep: "https://skillbuilder.aws/" },
  "ai-102": { name: "Microsoft Azure AI Engineer Associate (AI-102)", provider: "Microsoft", url: "https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-engineer/", group: "ml-eng", level: "Associate", prep: "https://learn.microsoft.com/en-us/training/" },
  "gcp-pmle": { name: "Google Cloud Professional Machine Learning Engineer", provider: "Google Cloud", url: "https://cloud.google.com/learn/certification/machine-learning-engineer", group: "ml-eng", level: "Professional" },
};

// Suggested (never required by default) certificates per role family in the job builder.
export const ROLE_CERTS = { web: ["fcc-be"], mobile: [], data: ["google-da"], ai: ["aws-aip"], security: ["security-plus"], devops: ["aws-ccp"] };

// Certificate groups an employer can ask for as "any one of these". Every certificate in a group counts.
export const GROUP_LABEL = {
  cloud: "Cloud fundamentals", data: "Data analysis", security: "Entry-level cybersecurity", "it-support": "IT support",
  frontend: "Front-end development", backend: "Back-end development", ai: "AI fundamentals", kubernetes: "Kubernetes administration",
  "pentest-jr": "Junior penetration testing", "pentest-pro": "Advanced penetration testing", soc: "Security operations (SOC analyst)",
  "data-science": "Data science", "ml-eng": "Machine learning engineering",
};
const ROLE_GROUPS = { web: ["backend", "frontend"], mobile: ["frontend"], data: ["data", "data-science"], ai: ["ai", "ml-eng", "cloud"], security: ["security", "soc", "pentest-jr", "it-support"], devops: ["cloud", "kubernetes"] };
export const groupMembers = (g) => Object.keys(CERTS).filter((k) => CERTS[k].group === g);
export function certTracks(roleKey, level = "fresh") {
  return (ROLE_GROUPS[roleKey] || []).map((g) => ({
    group: g, label: GROUP_LABEL[g], primary: groupMembers(g)[0], certs: groupMembers(g).map(certView),
    advice: CERTS[groupMembers(g)[0]].level === "Professional" && ["intern", "fresh"].includes(level) ? "Too advanced for a junior hire. Leave it out or list it as nice to have." : "Ask for any one of these. They cover the same ground.",
  }));
}

// How common certificates are among candidates (`pool` = candidate profiles). Counts only, never names.
export function certInsights(pool, ids = []) {
  const n = pool.length;
  const lists = pool.map((p) => (p.certs || []).filter((c) => CERTS[c]));
  const total = lists.reduce((t, l) => t + l.length, 0);
  const counts = {};
  for (const l of lists) for (const c of l) counts[c] = (counts[c] || 0) + 1;
  const per = (id) => {
    const eq = groupMembers(CERTS[id].group);
    const exact = lists.filter((l) => l.includes(id)).length;
    const any = lists.filter((l) => l.some((c) => eq.includes(c))).length;
    return { id, name: CERTS[id].name, group: CERTS[id].group, groupLabel: GROUP_LABEL[CERTS[id].group], exact, any, pct: n ? Math.round((any / n) * 100) : 0 };
  };
  return {
    pool: n,
    average: n ? Math.round((total / n) * 10) / 10 : 0,
    withAny: lists.filter((l) => l.length).length,
    top: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, count]) => ({ id, name: CERTS[id].name, count })),
    certs: [...new Set(ids)].filter((id) => CERTS[id]).slice(0, 12).map(per),
  };
}

// Broad categories so long certificate lists can be shown in short sections.
const GROUP_CATEGORY = { security: "Cybersecurity", soc: "Cybersecurity", "pentest-jr": "Cybersecurity", "pentest-pro": "Cybersecurity",
  data: "Data and AI", "data-science": "Data and AI", ai: "Data and AI", "ml-eng": "Data and AI",
  cloud: "Cloud", kubernetes: "Cloud", frontend: "Software development", backend: "Software development", "it-support": "IT support" };
export const CERT_CATEGORIES = ["Cybersecurity", "Data and AI", "Cloud", "Software development", "IT support"];
export const certView = (id) => (CERTS[id] ? { id, ...CERTS[id], groupLabel: GROUP_LABEL[CERTS[id].group] || "", category: GROUP_CATEGORY[CERTS[id].group] || "Other" } : null);
export const certCatalog = () => Object.keys(CERTS).map(certView);
const equivalentsOf = (id) => Object.keys(CERTS).filter((k) => k !== id && CERTS[k].group === CERTS[id]?.group);

// Clean a job's certificate list from the SME form.
export function cleanCerts(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((c) => c && CERTS[c.id] && !seen.has(c.id) && seen.add(c.id)).slice(0, 4).map((c) => ({ id: c.id, required: c.required === true }));
}

// What a candidate has and lacks for one job: skills from cited evidence, certificates (self-reported) with equivalents.
export function gapFor(profile, job, skillName) {
  const ev = profile?.evidence;
  const byId = Object.fromEntries((ev?.skills || []).map((s) => [s.id, s]));
  const skills = job.skills.map((id) => {
    const s = byId[id];
    const status = !ev ? "not_checked" : s ? s.status : "missing";
    return { id, name: skillName(id), status, reason: s?.reason || null, plan: status === "proven" ? null : RESOURCES[id] || null };
  });
  const held = new Set(profile?.certs || []);
  const certs = (job.certs || []).map((c) => {
    const eq = equivalentsOf(c.id);
    const exact = held.has(c.id);
    const viaEq = !exact ? eq.find((e) => held.has(e)) : null;
    return { ...certView(c.id), required: c.required, met: exact ? "exact" : viaEq ? "equivalent" : "no", heldAs: viaEq ? certView(viaEq) : null, equivalents: eq.map(certView) };
  });
  const score = skills.reduce((t, s) => t + (s.status === "proven" ? 1 : s.status === "partial" ? 0.5 : 0), 0) + certs.filter((c) => c.required && c.met !== "no").length;
  const total = skills.length + certs.filter((c) => c.required).length;
  return { skills, certs, ready: total ? Math.round((score / total) * 100) : 0, checked: Boolean(ev) };
}
