import { execa } from 'execa';
import type { AuthorRepo, GitCommitSummary, GitHubContributor, GitHubRepoInfo } from './types.js';

export function parseGitHubRepoInput(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/github\.com[/:]([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git|\/.*)?$/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2].replace(/\.git$/, '') };
  }

  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch) {
    return { owner: slugMatch[1], repo: slugMatch[2].replace(/\.git$/, '') };
  }

  return null;
}

async function fetchJsonWithGh(endpoint: string): Promise<unknown | null> {
  try {
    const res = await execa('gh', ['api', endpoint], { reject: false, timeout: 4500 });
    if (res.exitCode !== 0 || !res.stdout.trim()) return null;
    return JSON.parse(res.stdout) as unknown;
  } catch {
    return null;
  }
}

async function fetchJsonPublic(url: string): Promise<unknown | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'repo-canvas-cli'
      }
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchGitHubMetadata(owner: string, repo: string): Promise<GitHubRepoInfo | null> {
  if (!owner || !repo) return null;

  let source: 'gh-cli' | 'github-api' = 'gh-cli';
  let repoData = await fetchJsonWithGh(`repos/${owner}/${repo}`) as Record<string, unknown> | null;
  let releaseData: Record<string, unknown> | null = null;
  let contribData: Array<Record<string, unknown>> | null = null;
  let langData: Record<string, number> | null = null;

  if (repoData && typeof repoData.full_name === 'string') {
    const [rel, contrib, langs] = await Promise.all([
      fetchJsonWithGh(`repos/${owner}/${repo}/releases/latest`),
      fetchJsonWithGh(`repos/${owner}/${repo}/contributors?per_page=8`),
      fetchJsonWithGh(`repos/${owner}/${repo}/languages`)
    ]);
    releaseData = rel as Record<string, unknown> | null;
    contribData = Array.isArray(contrib) ? (contrib as Array<Record<string, unknown>>) : null;
    langData = (langs && typeof langs === 'object') ? (langs as Record<string, number>) : null;
  } else {
    source = 'github-api';
    const [repoRes, rel, contrib, langs] = await Promise.all([
      fetchJsonPublic(`https://api.github.com/repos/${owner}/${repo}`),
      fetchJsonPublic(`https://api.github.com/repos/${owner}/${repo}/releases/latest`),
      fetchJsonPublic(`https://api.github.com/repos/${owner}/${repo}/contributors?per_page=8`),
      fetchJsonPublic(`https://api.github.com/repos/${owner}/${repo}/languages`)
    ]);
    repoData = (repoRes && typeof repoRes === 'object') ? (repoRes as Record<string, unknown>) : null;
    releaseData = (rel && typeof rel === 'object') ? (rel as Record<string, unknown>) : null;
    contribData = Array.isArray(contrib) ? (contrib as Array<Record<string, unknown>>) : null;
    langData = (langs && typeof langs === 'object') ? (langs as Record<string, number>) : null;
  }

  if (!repoData || typeof repoData.full_name !== 'string') return null;

  const licenseObj = repoData.license as Record<string, unknown> | null | undefined;
  const contributors: GitHubContributor[] = (contribData ?? [])
    .filter((c) => typeof c.login === 'string')
    .slice(0, 8)
    .map((c) => ({
      login: String(c.login),
      contributions: Number(c.contributions ?? 0),
      url: typeof c.html_url === 'string' ? c.html_url : `https://github.com/${String(c.login)}`
    }));

  const languages = langData ? Object.keys(langData).slice(0, 6) : [];
  const topics = Array.isArray(repoData.topics) ? repoData.topics.map((t) => String(t)) : [];

  return {
    owner,
    repo,
    fullName: String(repoData.full_name),
    url: typeof repoData.html_url === 'string' ? repoData.html_url : `https://github.com/${owner}/${repo}`,
    description: typeof repoData.description === 'string' ? repoData.description : '',
    topics,
    defaultBranch: typeof repoData.default_branch === 'string' ? repoData.default_branch : 'main',
    stars: Number(repoData.stargazers_count ?? 0),
    forks: Number(repoData.forks_count ?? 0),
    openIssues: Number(repoData.open_issues_count ?? 0),
    license: typeof licenseObj?.spdx_id === 'string' && licenseObj.spdx_id !== 'NOASSERTION'
      ? licenseObj.spdx_id
      : '',
    latestRelease: typeof releaseData?.tag_name === 'string' ? releaseData.tag_name : '',
    contributors,
    languages,
    syncedAt: new Date().toISOString(),
    source
  };
}

export async function fetchAuthorRepos(owner: string, excludeRepo = ''): Promise<AuthorRepo[]> {
  if (!owner) return [];
  const endpoint = `users/${encodeURIComponent(owner)}/repos?sort=updated&per_page=10`;
  let raw = await fetchJsonWithGh(endpoint);
  if (!Array.isArray(raw)) {
    raw = await fetchJsonPublic(`https://api.github.com/${endpoint}`);
  }
  if (!Array.isArray(raw)) return [];

  return (raw as Array<Record<string, unknown>>)
    .filter((r) => typeof r.name === 'string' && !r.fork && r.name !== excludeRepo && r.name.toLowerCase() !== owner.toLowerCase())
    .sort((a, b) => Number(b.stargazers_count ?? 0) - Number(a.stargazers_count ?? 0))
    .slice(0, 6)
    .map((r) => ({
      name: String(r.name),
      fullName: String(r.full_name ?? `${owner}/${String(r.name)}`),
      url: typeof r.html_url === 'string' ? r.html_url : `https://github.com/${owner}/${String(r.name)}`,
      description: typeof r.description === 'string' ? r.description : '',
      language: typeof r.language === 'string' ? r.language : 'Code',
      stars: Number(r.stargazers_count ?? 0)
    }));
}

export async function fetchGitHubCommits(owner: string, repo: string, branch = 'main'): Promise<GitCommitSummary[]> {
  if (!owner || !repo) return [];
  const endpoint = `repos/${owner}/${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=10`;
  let raw = await fetchJsonWithGh(endpoint);
  if (!Array.isArray(raw)) {
    raw = await fetchJsonPublic(`https://api.github.com/${endpoint}`);
  }
  if (!Array.isArray(raw)) return [];

  return (raw as Array<Record<string, unknown>>).map((item) => {
    const commit = (item.commit ?? {}) as Record<string, unknown>;
    const author = (commit.author ?? {}) as Record<string, unknown>;
    const dateRaw = typeof author.date === 'string' ? author.date : '';
    return {
      sha: typeof item.sha === 'string' ? item.sha.slice(0, 7) : '',
      date: dateRaw ? dateRaw.slice(0, 10) : '',
      message: typeof commit.message === 'string' ? commit.message.split('\n')[0] : ''
    };
  }).filter((c) => Boolean(c.message));
}

export async function fetchGitHubTree(owner: string, repo: string, branch = 'main'): Promise<string[]> {
  const data = await fetchJsonPublic(`https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`) as {
    tree?: Array<{ path?: string; type?: string }>;
  } | null;
  if (!data?.tree) return [];
  return data.tree
    .filter((item) => item.type === 'blob' && typeof item.path === 'string')
    .map((item) => item.path as string)
    .slice(0, 120);
}

export async function fetchGitHubRawFile(owner: string, repo: string, branch: string, filePath: string): Promise<string> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${filePath}`, {
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return '';
    return await res.text();
  } catch {
    return '';
  }
}

export function buildGitHubSyncCommands(owner: string, repo: string, fileName = 'README.md'): string[] {
  const target = owner && repo ? `${owner}/${repo}` : 'owner/repo';
  return [
    'git checkout -b docs/update-readme',
    `git add ${fileName}`,
    'git commit -m "docs: update README via repo-canvas"',
    'git push -u origin docs/update-readme',
    `gh pr create --repo ${target} --title "docs: refresh README.md" --body "Updated README.md with repo-canvas."`
  ];
}
