// Evidence finder + verifier. Pure code: the verifier, not the AI, decides what reaches the screen.
import { SKILLS, SKILL_BY_ID } from "./skills.mjs";

export const DEP_FILES = /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|Pipfile|pom\.xml|build\.gradle|composer\.json|Gemfile)$/i;
const SKIP_FOR_CODE = /(^|\/)(README[^/]*|[^/]+\.md|LICENSE[^/]*|[^/]+\.lock|package-lock\.json)$/i;
const MAX_PER_SKILL = 3;
const SNIPPET_AFTER = 5;

const norm = (s) => String(s).replace(/\s+/g, " ").trim();

// files: [{ path, text }]. Returns { citations, depsOnly: Set(skillId) }
export function findEvidence(files, skillIds) {
  const wanted = skillIds?.length ? skillIds.map((id) => SKILL_BY_ID[id]).filter(Boolean) : SKILLS;
  const citations = [];
  const depsOnly = new Set();

  for (const f of files) {
    if (DEP_FILES.test(f.path)) {
      const lower = `\n${f.text.toLowerCase()}\n`;
      for (const sk of wanted) {
        if (sk.deps.some((d) => new RegExp(`["'\\s]${d.replace(/[.*+?^${}()|[\]\\/@-]/g, "\\$&")}["'\\s=<>~]`).test(lower))) depsOnly.add(sk.id);
      }
      continue;
    }
    if (SKIP_FOR_CODE.test(f.path)) continue;
    const lines = f.text.split(/\r?\n/);
    for (const sk of wanted) {
      if (sk.files && !sk.files.test(f.path)) continue;
      // one citation per skill per file keeps evidence spread across the project
      if (citations.some((c) => c.skill === sk.id && c.path === f.path)) continue;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.length > 400) continue; // minified or generated
        if (sk.code.some((re) => re.test(line))) {
          const end = Math.min(lines.length, i + 1 + SNIPPET_AFTER);
          citations.push({ skill: sk.id, path: f.path, start: i + 1, end, quote: line.trim(), source: "rule" });
          break;
        }
      }
    }
  }
  return { citations, depsOnly };
}

// Check one citation against the fetched files. Returns { ok, reason }.
export function verifyCitation(c, fileMap) {
  const text = fileMap.get(c.path);
  if (text === undefined) return { ok: false, reason: "File was not part of the fetched repository" };
  const lines = text.split(/\r?\n/);
  const start = Number(c.start), end = Number(c.end);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) return { ok: false, reason: "Line numbers are not valid" };
  if (end > lines.length) return { ok: false, reason: `File has only ${lines.length} lines` };
  if (end - start > 30) return { ok: false, reason: "Citation is too long to check (over 30 lines)" };
  const q = norm(c.quote);
  if (q.length < 8) return { ok: false, reason: "Quote is too short to prove anything" };
  if (!norm(lines.slice(start - 1, end).join(" ")).includes(q)) return { ok: false, reason: `Quote not found in lines ${start} to ${end}` };
  if (!SKILL_BY_ID[c.skill]) return { ok: false, reason: "Unknown skill" };
  return { ok: true };
}

// Build the per-skill result the employer sees.
export function assess({ files, skillIds, aiCitations = [], ownership, linkFor }) {
  const fileMap = new Map(files.map((f) => [f.path, f.text]));
  let found;
  try {
    found = findEvidence(files, skillIds);
  } catch {
    return { skills: (skillIds || []).map((id) => ({ id, name: SKILL_BY_ID[id]?.name || id, status: "not_analysed", reason: "Analysis failed, so nothing is claimed", citations: [] })), rejected: [] };
  }
  const all = [...found.citations, ...aiCitations.map((c) => ({ source: "ai", ...c }))];
  const verified = [], rejected = [];
  for (const c of all) {
    let v;
    try { v = verifyCitation(c, fileMap); } catch { v = { ok: false, reason: "Verifier error" }; }
    if (v.ok) verified.push(c); else rejected.push({ ...c, quote: String(c.quote || "").slice(0, 200), reason: v.reason });
  }

  const ids = skillIds?.length ? skillIds : [...new Set(verified.map((c) => c.skill))];
  const skills = ids.map((id) => {
    const sk = SKILL_BY_ID[id];
    // de-duplicate same file and overlapping lines, prefer distinct files
    const mine = [];
    for (const c of verified.filter((x) => x.skill === id)) {
      if (mine.some((m) => m.path === c.path && c.start <= m.end && m.start <= c.end)) continue;
      mine.push(c);
    }
    const pref = (c) => (sk.prefer && sk.prefer.test(c.quote) ? 0 : 1) + (c.source === "rule" ? 0 : 2);
    mine.sort((a, b) => pref(a) - pref(b));
    const cites = mine.slice(0, MAX_PER_SKILL).map((c) => ({
      ...c,
      snippet: fileMap.get(c.path).split(/\r?\n/).slice(c.start - 1, c.end).join("\n"),
      url: linkFor ? linkFor(c) : null,
    }));
    let status, reason;
    if (cites.length >= 2 && ownership.ok) { status = "proven"; reason = `${cites.length} places in the code, checked line by line`; }
    else if (cites.length >= 2) { status = "partial"; reason = `Found in the code, but ${ownership.reason}`; }
    else if (cites.length === 1) { status = "partial"; reason = "Found in one place only"; }
    else if (found.depsOnly.has(id)) { status = "partial"; reason = "Library is installed, but no code uses it yet"; }
    else { status = "missing"; reason = "No evidence found in this repository"; }
    return { id, name: sk.name, status, reason, citations: cites };
  });

  return { skills, rejected };
}
