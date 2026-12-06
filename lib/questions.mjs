// Understanding check: questions about the candidate's own code, and grading of their answers.
import { SKILL_BY_ID } from "./skills.mjs";
import { askJSON, aiEnabled } from "./claude.mjs";

const loc = (c) => `${c.path} (lines ${c.start} to ${c.end})`;

// Pick up to 3 citations from different skills, proven first.
export function pickCitations(skills) {
  const order = { proven: 0, partial: 1 };
  const out = [];
  for (const s of [...skills].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9))) {
    if (s.citations[0] && out.length < 3) out.push(s.citations[0]);
  }
  return out;
}

export async function makeQuestions(citations) {
  const rule = citations.map((c, i) => {
    const sk = SKILL_BY_ID[c.skill];
    return { id: `q${i + 1}`, skill: c.skill, skillName: sk.name, question: sk.question.replace("{loc}", loc(c)), covers: sk.covers, citation: c, source: "rule" };
  });
  if (!aiEnabled() || !rule.length) return { questions: rule, mode: "rule" };
  try {
    const data = rule.map((q) => `### ${q.id} | skill: ${q.skillName} | ${loc(q.citation)}\n${q.citation.snippet}`).join("\n\n");
    const out = await askJSON({
      task: "For each code excerpt, write ONE question that only the person who wrote this code could answer well in 2 to 3 sentences, plus 3 short points a good answer covers. Refer to the file and line range. Keep questions friendly and specific to the code.",
      data,
      schema: {
        type: "object", additionalProperties: false, required: ["items"],
        properties: { items: { type: "array", items: { type: "object", additionalProperties: false, required: ["id", "question", "covers"],
          properties: { id: { type: "string" }, question: { type: "string" }, covers: { type: "array", items: { type: "string" } } } } } },
      },
    });
    const byId = new Map((out.items || []).map((x) => [x.id, x]));
    return {
      mode: "ai",
      questions: rule.map((q) => {
        const a = byId.get(q.id);
        return a && a.question ? { ...q, question: a.question.slice(0, 400), covers: (a.covers || []).slice(0, 4).map((s) => String(s).slice(0, 160)), source: "ai" } : q;
      }),
    };
  } catch {
    return { questions: rule, mode: "rule", note: "AI was unavailable, so standard questions are shown." };
  }
}

// Identifiers in the snippet (function, variable, table names) the author would naturally mention.
function identifiers(snippet) {
  const stop = new Set(["const", "let", "var", "function", "return", "async", "await", "import", "from", "export", "default", "require", "true", "false", "null", "undefined", "this", "new", "if", "else", "try", "catch", "res", "req", "def", "self", "class", "string", "number", "json", "status", "send", "then", "error", "data", "value", "select", "where", "into", "values", "from", "table", "create", "insert", "update"]);
  const words = snippet.match(/[A-Za-z_][A-Za-z0-9_]{3,}/g) || [];
  return [...new Set(words.filter((w) => !stop.has(w.toLowerCase())))].slice(0, 25);
}

export async function grade({ question, answer, snippet, covers }) {
  const text = String(answer || "").slice(0, 3000);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const ids = identifiers(String(snippet || ""));
  const mentioned = ids.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(text));

  const rule = (() => {
    let verdict = "weak";
    if (words >= 25 && mentioned.length >= 2) verdict = "strong";
    else if (words >= 12 && mentioned.length >= 1) verdict = "partial";
    return {
      mode: "rule", verdict,
      reasons: [
        `${words} words.`,
        mentioned.length ? `Mentions names from the code: ${mentioned.slice(0, 5).join(", ")}.` : "Does not mention any names from the code.",
        "AI grading is off, so tick the checklist yourself.",
      ],
      followUp: "Ask the candidate to change one line live and explain the effect.",
    };
  })();
  if (!aiEnabled() || words < 3) return rule;

  try {
    const out = await askJSON({
      task: "Grade whether the candidate's answer shows they understand this code. Compare the answer with the code only. Ignore confident tone; reward correct specifics. verdict: strong, partial or weak. Give 2 to 3 short reasons a non-technical HR officer can read, which points of the checklist were covered, and one follow-up question.",
      data: `QUESTION:\n${question}\n\nCODE:\n${snippet}\n\nCHECKLIST:\n${(covers || []).map((c, i) => `${i}: ${c}`).join("\n")}\n\nCANDIDATE ANSWER:\n${text}`,
      schema: {
        type: "object", additionalProperties: false, required: ["verdict", "reasons", "covered", "followUp"],
        properties: {
          verdict: { type: "string", enum: ["strong", "partial", "weak"] },
          reasons: { type: "array", items: { type: "string" } },
          covered: { type: "array", items: { type: "integer" } },
          followUp: { type: "string" },
        },
      },
    });
    return { mode: "ai", verdict: out.verdict, reasons: out.reasons.slice(0, 3).map((r) => String(r).slice(0, 240)), covered: out.covered, followUp: String(out.followUp).slice(0, 300) };
  } catch {
    return { ...rule, note: "AI was unavailable, so the rule-based check is shown." };
  }
}
