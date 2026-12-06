// In-app helpbot. Answers questions about how to use BuktiKerja only.
// With an API key, Claude answers from GUIDE below; without one (or on any error), a keyword FAQ answers.
// Questions are untrusted text: Claude gets no tools, a fixed JSON shape, and links are checked against LINKS.
import { askJSON, aiEnabled } from "./claude.mjs";

// Screens the bot may link to. Anything else is dropped.
export const LINKS = {
  "#/home": "Home", "#/jobs": "Jobs", "#/jobs/new": "Post a job", "#/applications": "Applicants / Applied",
  "#/check": "Quick check", "#/proof": "My proof", "#/grow": "Grow (gap plan)", "#/profile": "Profile", "#/security": "Security demo",
  "#/roadmap": "Roadmap", "#/tour": "Guided tour",
};

const GUIDE = `
BuktiKerja helps Malaysian SMEs hire IT staff on proof, not claims. It compares a public GitHub project with an IT job ad and marks each skill Proven, Partial or Missing, with links to the exact lines of code, pinned to one commit.

TWO KINDS OF ACCOUNT
- Employer (SME). Demo: Farah, HR officer at Contoh Retail (fictional).
- Job seeker. Demo: Aina, fresh Computer Science graduate (fictional).
Demo accounts are shared and read-only for visitors: saving, posting a job, applying or changing a status asks for the team's demo password. Anyone can create a free account to try saving their own data. Data resets when the server restarts.

EMPLOYER SCREENS
- Home (#/home): open jobs, new applicants, interviews and the hiring pipeline.
- Post a job (#/jobs/new): describe the work in plain words (or tap "Fill in an example"), choose level, location and work mode, tap "Suggest a job ad". You get a realistic junior job ad with 3 to 4 must-have skills, a pay range checked against DOSM 2025 wage data, suggested certificate groups (any one certificate in a group counts) and screening questions. Then publish.
- Quick check (#/check): type a GitHub username and tap "Show their projects" to pick one of their public projects (or paste a project link), then choose a job from the list (employers see their own jobs, job seekers see open jobs) or pick "Paste my own job ad". Or tap "Use the sample project and ad". Each skill is Proven, Partial or Missing. Open a skill to see the exact lines of code.
- Applicants (#/applications): filter by New, Shortlisted, Interview or Not progressing. Open an applicant to see skills proven in their code, CV claims that were rejected because they pointed to code that does not exist, quiz score, certificates (self-reported) and answers. Change the status, check their project, and get interview questions about their own code.
- Profile (#/profile): download your data, sign out, roadmap.

JOB SEEKER SCREENS
- Home (#/home): how job-ready you are for the open jobs and your next best step.
- My proof (#/proof, from Home: "See how each skill is proven"): every skill the project proves, each with a checklist (2 or more verified places in the code, 30% of the commits), the exact lines of code and a GitHub link, whether a rule or AI found it, why a skill is only Partial, skills open jobs want that are not in the code yet, claims that did not count, and what employers see.
- Profile (#/profile): type your GitHub username and pick a project (or paste a project link) and tap "Check my project"; tick certificates you hold (grouped by category). Employers see certificates as self-reported.
- Jobs (#/jobs): every open job with your match. Open one to see what it still needs.
- Grow (#/grow): your gap plan: for each missing skill, a project idea that would prove it, free courses and official certificate links. Equivalent certificates count (for example Azure Fundamentals counts for an AWS Cloud Practitioner requirement).
- Apply: open a job, answer the screening questions and short quiz, agree to share your answers and project.
- Applied (#/applications): track the status of your applications.
- Quick check (#/check): check any project against any job ad.

HOW THE CHECK WORKS
- Reads up to 40 files of a public GitHub project at one commit.
- AI (Claude) may suggest evidence. A checker that uses no AI re-opens every cited file and rejects any quote that is not really on those lines. The AI never decides a status.
- Proven needs 2 or more verified citations and at least 30% of the commits. It shows who committed the code, not who typed it.

SECURITY AND PRIVACY
- Security demo (#/security): runs 10 real attacks from your browser against the live server; all are blocked.
- Never collected: IC/MyKad number, race, religion, health data. Consent is asked before reading a project. Employers never see a job seeker's email. Users can download or delete their own data.

ROADMAP (#/roadmap): sponsorships and funding, free and government-funded classes, events and meetups near you, a shareable proof link, alerts, paid project challenges, career-centre dashboard, mentor reviews, Bahasa Melayu. All planned, not built. No partnerships yet.
`;

const FAQ = [
  [/post|job ad|hire|create.*job|new job|advert/i, "Go to Jobs, then Post a job. Describe the work in your own words (or tap \"Fill in an example\") and tap \"Suggest a job ad\". You get a junior job ad, a pay range checked against DOSM data, certificate groups and screening questions. On the demo account, publishing needs the team's demo password.", ["#/jobs/new"]],
  [/quick check|check (a|any|my)? ?(repo|project|github)|github|repo/i, "Open Quick check, paste a public GitHub project link and an IT job ad (or tap \"Use the sample project and ad\"), then check. Each skill shows Proven, Partial or Missing; open a skill to see the exact lines of code.", ["#/check"]],
  [/applicant|candidate|shortlist|interview|status/i, "Open Applicants. Filter by status, open an applicant to see skills proven in their code, rejected CV claims and quiz score, then change their status. On the demo account, changing a status needs the team's demo password.", ["#/applications"]],
  [/my (proof|skills)|proven skill|how (was|is) .*proven|which lines|my code/i, "Open My proof (from Home, tap \"See how each skill is proven\"). Each skill shows the lines of code behind it, a link to GitHub, and why a skill is only Partial.", ["#/proof"]],
  [/gap|grow|learn|course|missing|improve|ready/i, "Open Grow. For each missing skill you get a project idea that would prove it, free courses and official certificate links.", ["#/grow"]],
  [/cert/i, "Job seekers tick certificates on their Profile (grouped by category). Employers ask for a group: any one certificate in the group counts. Certificates are shown as self-reported.", ["#/profile"]],
  [/apply|application/i, "Open Jobs, choose a job and tap Apply. Answer the screening questions and short quiz, then agree to share your answers and project. Track it under Applied.", ["#/jobs", "#/applications"]],
  [/password|read.?only|locked|\bsave|unlock|\b(edit|change|delete)\b.*demo/i, "The two demo accounts are shared, so visitors can look around and run checks but not change anything. Saving needs the team's demo password. Create a free account to try saving your own data.", []],
  [/secur|attack|hack|safe/i, "Open the Security demo and tap \"Run the attacks now\". Your browser sends 10 real attacks to the live server and shows each one being blocked.", ["#/security"]],
  [/privacy|data|delete|pdpa|ic\b|mykad/i, "We never collect IC/MyKad numbers, race, religion or health data. You can download your data from Profile, and delete your own account there too (the shared demo accounts cannot be deleted).", ["#/profile"]],
  [/\bai\b|claude|how.*(work|check)|proven|verify|hallucinat/i, "AI may suggest which lines prove a skill, but a checker that uses no AI re-opens every file and rejects any quote that is not really there. Proven needs 2 or more verified citations and at least 30% of the commits.", ["#/check"]],
  [/roadmap|future|next|plan|sponsor|event|class/i, "See the Roadmap: sponsorships, government-funded classes, events near you and more. All are planned, not built yet.", ["#/roadmap"]],
  [/tour|start|begin|how (do|to) (i )?use|help|what can/i, "Take the guided tour: it walks you through every screen for your account type, with a button to open each one.", ["#/tour"]],
];

function fromFaq(q) {
  const hit = FAQ.find(([re]) => re.test(q));
  const [, answer, links] = hit || [null, "I can help with using BuktiKerja: posting a job, Quick check, applicants, your gap plan, certificates, applying, security and privacy. Try the guided tour for a walk through every screen.", ["#/tour"]];
  return { answer, links: links.map((href) => ({ href, label: LINKS[href] })), mode: "rule" };
}

export async function answerHelp(question, role) {
  const q = String(question || "").trim().slice(0, 500);
  if (!aiEnabled()) return fromFaq(q);
  try {
    const out = await askJSON({
      task: `You are the in-app help assistant for BuktiKerja. The user is signed in as: ${role === "sme" ? "an employer (SME)" : role === "candidate" ? "a job seeker" : "a visitor"}. Answer their question about using the app in at most 90 words of plain English, using only the GUIDE. If the question is not about BuktiKerja or the GUIDE does not cover it, say briefly what you can help with. Never invent features, numbers or partners. Suggest up to 2 screens from this list as links: ${Object.keys(LINKS).join(", ")}.\n\nGUIDE:\n${GUIDE}`,
      data: `USER QUESTION:\n${q}`,
      schema: { type: "object", additionalProperties: false, required: ["answer", "links"], properties: { answer: { type: "string" }, links: { type: "array", items: { type: "string" } } } },
      maxTokens: 1500,
    });
    const links = [...new Set((out.links || []).filter((x) => LINKS[x]))].slice(0, 2).map((href) => ({ href, label: LINKS[href] }));
    return { answer: String(out.answer || "").slice(0, 800), links, mode: "ai" };
  } catch {
    return fromFaq(q);
  }
}
