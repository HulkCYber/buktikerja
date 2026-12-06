// Fetch a public GitHub repository safely. Every URL is built here from validated parts (blocks SSRF).
const REPO_RE = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/;
const USER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const CODE_EXT = /\.(js|jsx|ts|tsx|mjs|cjs|py|java|kt|go|rb|php|cs|sql|vue|svelte|ya?ml)$|(^|\/)(Dockerfile[^/]*|package\.json|requirements\.txt|pyproject\.toml|pom\.xml|composer\.json)$/i;
const SKIP_DIR = /(^|\/)(node_modules|vendor|dist|build|\.next|out|coverage|venv|\.venv|__pycache__|target|public\/assets|migrations)\//i;
const SKIP_FILE = /\.min\.(js|css)$|(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/i;
export const MAX_FILES = 40;
export const MAX_BYTES = 1_000_000;

export function parseRepoUrl(url) {
  const m = REPO_RE.exec(String(url || "").trim());
  if (!m || m[2] === "." || m[2] === "..") return null;
  return { owner: m[1], repo: m[2] };
}
export const validUsername = (u) => USER_RE.test(String(u || ""));

async function gh(path, { raw = false } = {}) {
  const headers = { "user-agent": "buktikerja-demo", accept: raw ? "text/plain" : "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN && !raw) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const url = raw ? `https://raw.githubusercontent.com${path}` : `https://api.github.com${path}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal, redirect: "error" });
    if (res.status === 404) throw Object.assign(new Error("Repository not found or not public"), { user: true });
    if (res.status === 403 || res.status === 429) throw Object.assign(new Error("GitHub rate limit reached. Try again in a few minutes, or use the sample."), { user: true });
    if (!res.ok) throw new Error(`GitHub error ${res.status}`);
    return raw ? await res.text() : await res.json();
  } finally {
    clearTimeout(t);
  }
}

const enc = (p) => p.split("/").map(encodeURIComponent).join("/");

export async function fetchRepo({ owner, repo }, username) {
  const meta = await gh(`/repos/${owner}/${repo}`);
  if (meta.private) throw Object.assign(new Error("Only public repositories can be checked"), { user: true });
  const branch = meta.default_branch;
  const head = await gh(`/repos/${owner}/${repo}/commits/${encodeURIComponent(branch)}`);
  const sha = head.sha;
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Unexpected commit id");
  const tree = await gh(`/repos/${owner}/${repo}/git/trees/${sha}?recursive=1`);

  const candidates = (tree.tree || [])
    .filter((n) => n.type === "blob" && CODE_EXT.test(n.path) && !SKIP_DIR.test(n.path) && !SKIP_FILE.test(n.path) && n.size > 0 && n.size <= MAX_BYTES)
    // manifests first, then smaller files (more likely hand-written)
    .sort((a, b) => (/package\.json$|requirements\.txt$/.test(b.path) - /package\.json$|requirements\.txt$/.test(a.path)) || a.size - b.size);
  const picked = candidates.slice(0, MAX_FILES);

  const files = [];
  for (let i = 0; i < picked.length; i += 8) {
    const batch = picked.slice(i, i + 8);
    const texts = await Promise.all(batch.map((n) => gh(`/${owner}/${repo}/${sha}/${enc(n.path)}`, { raw: true }).catch(() => null)));
    batch.forEach((n, j) => { if (texts[j] !== null) files.push({ path: n.path, text: texts[j] }); });
  }

  // Ownership: did this candidate write the code?
  let ownership = { ok: false, reason: "we could not confirm who wrote it", share: null };
  try {
    const contributors = await gh(`/repos/${owner}/${repo}/contributors?per_page=100`);
    const total = contributors.reduce((s, c) => s + (c.contributions || 0), 0);
    const who = (username || owner).toLowerCase();
    const me = contributors.find((c) => String(c.login).toLowerCase() === who);
    const share = me && total ? Math.round((me.contributions / total) * 100) : 0;
    ownership = share >= 30
      ? { ok: true, reason: `${who} made ${share}% of the commits`, share }
      : { ok: false, reason: `${who} made only ${share}% of the commits`, share };
  } catch { /* keep default: fail closed */ }

  return {
    owner, repo, sha, branch,
    totalCodeFiles: candidates.length,
    files,
    ownership,
    linkFor: (c) => `https://github.com/${owner}/${repo}/blob/${sha}/${enc(c.path)}#L${c.start}-L${c.end}`,
  };
}

// A user's own public projects, most recently updated first (forks and archived projects left out).
export async function listRepos(username) {
  if (!validUsername(username)) throw Object.assign(new Error("Type a GitHub username, for example octocat"), { user: true });
  let list;
  try { list = await gh(`/users/${username}/repos?per_page=100&sort=pushed&type=owner`); }
  catch (e) { if (/not found/i.test(e.message)) throw Object.assign(new Error("No GitHub user with that name"), { user: true }); throw e; }
  return (Array.isArray(list) ? list : [])
    .filter((r) => !r.fork && !r.archived && !r.private && r.owner && validUsername(r.owner.login) && /^[A-Za-z0-9._-]{1,100}$/.test(r.name || ""))
    .slice(0, 30)
    .map((r) => ({ name: r.name, url: `https://github.com/${r.owner.login}/${r.name}`, description: String(r.description || "").slice(0, 140), language: r.language || null, pushedAt: r.pushed_at || null, stars: r.stargazers_count || 0 }));
}
