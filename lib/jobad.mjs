// Job-ad reality check: rule-based, explainable, no AI needed.
import { readFileSync } from "node:fs";
import { SKILLS } from "./skills.mjs";

const WAGES = JSON.parse(readFileSync(new URL("../public/data/dosm-wages.json", import.meta.url), "utf8"));
const THIS_YEAR = new Date().getFullYear();

// Year each technology was first publicly released (1.0 where noted).
// Used only to spot impossible "N years of X" requirements.
export const TECH_RELEASE = {
  "react native": 2015, react: 2013, "next.js": 2016, nextjs: 2016, vue: 2014, svelte: 2016,
  angular: 2016, typescript: 2012, docker: 2013, kubernetes: 2014, terraform: 2014,
  flutter: 2017, kotlin: 2016, swift: 2014, rust: 2015, golang: 2012, tensorflow: 2015,
  pytorch: 2016, fastapi: 2018, tailwind: 2017, deno: 2020, bun: 2023, langchain: 2022,
  "github actions": 2019, "power bi": 2015, snowflake: 2014, databricks: 2013,
};

// Plain-word explanations of common jargon, for non-technical HR.
export const GLOSSARY = {
  "full stack": "Builds both the screens users see and the server code behind them.",
  "full-stack": "Builds both the screens users see and the server code behind them.",
  "front end": "The part of an app users see and click.",
  "back end": "The server code that stores data and does the work behind the screens.",
  "rest api": "A standard way for two programs to send data to each other over the web.",
  api: "A way for one program to talk to another.",
  "ci/cd": "Automatic checks and releases every time code changes.",
  microservices: "An app split into many small services. Usually needed only at large scale.",
  kubernetes: "Software that runs many containers across many servers. Rare for a junior role.",
  docker: "Packages an app so it runs the same on any computer.",
  aws: "Amazon's cloud servers.",
  devops: "Running, releasing and monitoring software in production.",
  "machine learning": "Programs that learn patterns from data to make predictions.",
  sql: "The language used to read and write data in a database.",
  git: "A tool that tracks every change to code. Basic for any developer.",
  agile: "Working in short cycles with frequent check-ins.",
  "owasp": "A well-known list of the most common web security risks.",
};

const BUZZWORDS = ["rockstar", "ninja", "guru", "wizard", "unicorn", "superstar", "10x", "work hard play hard", "like a family"];

const LEVELS = {
  intern: { label: "Intern", maxYears: 0 },
  fresh: { label: "Fresh graduate / junior", maxYears: 1 },
  mid: { label: "Mid-level", maxYears: 5 },
  senior: { label: "Senior", maxYears: 99 },
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const techRe = (t) => new RegExp(`(^|[^a-z0-9])${escapeRe(t)}(?![a-z0-9])`, "i");

export function checkJobAd({ title = "", text = "", level = "fresh", payMin, payMax }) {
  const ad = `${title}\n${text}`.slice(0, 20000);
  const lower = ad.toLowerCase();
  const findings = [];
  const add = (severity, heading, detail, fix) => findings.push({ severity, heading, detail, fix });
  const lvl = LEVELS[level] || LEVELS.fresh;

  // 1. Years of experience vs level
  const yearMatches = [...ad.matchAll(/(\d{1,2})\s*\+?\s*(?:-|to)?\s*(?:\d{1,2})?\s*(?:years?|yrs?|tahun)/gi)];
  const maxYearsAsked = yearMatches.reduce((m, x) => Math.max(m, Number(x[1])), 0);
  if (maxYearsAsked > lvl.maxYears + 1) {
    add("fix", `Asks for ${maxYearsAsked}+ years, but the role is ${lvl.label.toLowerCase()}`,
      "Graduates and career switchers will skip this ad, or apply without the years and be filtered out.",
      level === "intern" || level === "fresh"
        ? "Replace years with what the person must be able to do, for example \"has built and shipped one web app\"."
        : `Ask for at most ${lvl.maxYears} years, or describe the work instead.`);
  }
  if (/fresh grad/i.test(ad) && maxYearsAsked >= 2) {
    add("fix", "Says \"fresh graduates welcome\" and asks for years of experience",
      "The two lines contradict each other.", "Keep one. If you want graduates, remove the years.");
  }

  // 2. Impossible technology ages: "N years ... React" on the same line or sentence
  const sentences = ad.split(/[\n.;•]+/);
  const seenTech = new Set();
  for (const s of sentences) {
    const y = s.match(/(\d{1,2})\s*\+?\s*(?:years?|yrs?|tahun)/i);
    if (!y) continue;
    const n = Number(y[1]);
    for (const [tech, year] of Object.entries(TECH_RELEASE)) {
      if (seenTech.has(tech) || !techRe(tech).test(s)) continue;
      const possible = THIS_YEAR - year;
      if (n > possible) {
        seenTech.add(tech);
        const name = (s.match(new RegExp(escapeRe(tech), "i")) || [tech])[0]; // as the employer wrote it
        add("fix", `${n} years of ${name} is not possible`,
          `${name} was first released in ${year}. Nobody has more than ${possible} years with it, so this filters out every honest applicant.`,
          `Ask for "working experience with ${name}" instead of a number of years.`);
      }
    }
  }

  // 3. Wish list: how many distinct technical skills are demanded
  const skillsAsked = SKILLS.filter((sk) => sk.adWords.some((w) => techRe(w).test(lower)));
  const techNames = Object.keys(TECH_RELEASE).filter((t) => techRe(t).test(lower));
  const breadth = new Set([...skillsAsked.map((s) => s.id), ...techNames]).size;
  if ((level === "intern" || level === "fresh") && breadth >= 7) {
    add("check", `Lists about ${breadth} different technical areas for a junior role`,
      "One junior hire rarely covers all of these. Long lists put off good applicants who meet most, but not all, of them.",
      "Mark 3 to 4 as must-have and move the rest to nice-to-have.");
  }

  // 4. Buzzwords
  const buzz = BUZZWORDS.filter((b) => lower.includes(b));
  if (buzz.length) {
    add("check", `Uses ${buzz.map((b) => `"${b}"`).join(", ")}`,
      "These words say little about the job and can read as long hours or an unclear role.",
      "Say what the person will build in the first 3 months.");
  }

  // 5. Pay vs DOSM
  const pay = payCheck({ level, payMin, payMax });
  if (pay) add(pay.severity, pay.heading, pay.detail, pay.fix);

  if (!/salary|rm\s?\d|gaji/i.test(ad) && !payMax) {
    add("check", "No salary shown", "Ads without pay get fewer applicants and more mismatched ones.", "Show a pay range.");
  }

  // Glossary for terms present
  const glossary = Object.entries(GLOSSARY)
    .filter(([term]) => techRe(term).test(lower))
    .filter(([term], i, arr) => !(term === "api" && arr.some(([t]) => t === "rest api")))
    .filter(([term], i, arr) => !(term === "full-stack" && arr.some(([t]) => t === "full stack")))
    .map(([term, meaning]) => ({ term, meaning }));

  return {
    findings,
    glossary,
    requiredSkills: skillsAsked.map((s) => ({ id: s.id, name: s.name })),
    maxYearsAsked,
    wagesSource: WAGES.source,
  };
}

function payCheck({ level, payMin, payMax }) {
  const lo = Number(payMin) || 0;
  const hi = Number(payMax) || lo;
  if (!hi) return null;
  const pro = WAGES.occupation.professionals.median;
  const skilled = WAGES.skill.skilled.median;
  const semi = WAGES.skill.semi_skilled.median;
  const range = lo && lo !== hi ? `RM${lo.toLocaleString()} to RM${hi.toLocaleString()}` : `RM${hi.toLocaleString()}`;
  const base = `DOSM ${WAGES.year} medians for all employees of all ages: Professionals RM${pro.toLocaleString()}, skilled jobs RM${skilled.toLocaleString()}, semi-skilled jobs RM${semi.toLocaleString()}.`;
  if (hi < 1700) {
    return { severity: "fix", heading: `Offer of ${range} is below the national minimum wage (RM1,700)`, detail: base, fix: "Raise the offer to at least RM1,700." };
  }
  if (hi < semi) {
    return { severity: "fix", heading: `Offer of ${range} is below the semi-skilled median`,
      detail: `${base} A degree-level technical role paid below semi-skilled work will struggle to hire or keep people.`,
      fix: `Consider at least RM${semi.toLocaleString()}, or explain other benefits clearly.` };
  }
  if ((level === "mid" || level === "senior") && hi < pro) {
    return { severity: "check", heading: `Offer of ${range} is below the Professionals median`,
      detail: `${base} Experienced hires compare against this.`, fix: "Check the range against similar ads before posting." };
  }
  return { severity: "ok", heading: `Offer of ${range} is within a realistic range for this level`,
    detail: `${base} Junior pay is usually below these all-ages medians; this is a sanity check, not a target.`, fix: "" };
}
