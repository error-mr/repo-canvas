import type { Dirent } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  fetchGitHubMetadata,
  fetchGitHubRawFile,
  fetchGitHubTree,
  parseGitHubRepoInput
} from './github.js';
import type { EntryPointSummary, ProjectMetadata } from './types.js';

export interface ScanOptions {
  cwd?: string;
  githubRepo?: string;
  includeGitHub?: boolean;
  remoteOnly?: boolean;
}

export type RepositoryMetadata = ProjectMetadata;

const IGNORED_DIRECTORIES = new Set(['node_modules', '.git', 'dist', 'coverage', '.next', '.turbo', 'build', '.repo-canvas']);

const CANDIDATE_ENTRY_POINTS = [
  'src/index.ts',
  'src/index.tsx',
  'src/index.js',
  'src/main.ts',
  'src/main.tsx',
  'src/server.ts',
  'src/app.ts',
  'index.ts',
  'index.js',
  'main.py',
  'app.py',
  'src/main.rs',
  'main.go'
];

async function exists(filePath: string): Promise<boolean> {
  try { await fs.access(filePath); return true; } catch { return false; }
}

async function readText(filePath: string): Promise<string> {
  try { return await fs.readFile(filePath, 'utf8'); } catch { return ''; }
}

function parseGitHubRemote(config: string): { owner: string; repo: string; remoteUrl: string } {
  const remoteMatch = config.match(/url\s*=\s*(\S+)/);
  if (!remoteMatch) return { owner: '', repo: '', remoteUrl: '' };
  const remoteUrl = remoteMatch[1];
  const githubMatch = remoteUrl.match(/(?:github\.com[/:])([^/]+)\/([^/\s]+?)(?:\.git)?$/i);
  if (!githubMatch) return { owner: '', repo: '', remoteUrl };
  return { owner: githubMatch[1], repo: githubMatch[2].replace(/\.git$/, ''), remoteUrl };
}

function detectLicenseFromText(text: string): string {
  if (!text) return 'Not specified';
  if (/MIT License|Permission is hereby granted, free of charge/i.test(text)) return 'MIT';
  if (/Apache License/i.test(text)) return 'Apache-2.0';
  if (/GNU GENERAL PUBLIC LICENSE|GPL/i.test(text)) return 'GPL-3.0';
  if (/ISC License/i.test(text)) return 'ISC';
  if (/Mozilla Public License/i.test(text)) return 'MPL-2.0';
  return 'Custom';
}

async function detectLicense(root: string): Promise<string> {
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING']) {
    const file = path.join(root, name);
    if (!(await exists(file))) continue;
    return detectLicenseFromText(await readText(file));
  }
  return 'Not specified';
}

async function buildFolderTree(root: string, prefix = '', depth = 3): Promise<string[]> {
  if (depth < 0) return [];
  let entries: Dirent[] = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true });
  } catch { return []; }
  const visible = entries
    .filter((entry) => !entry.name.startsWith('.') && !IGNORED_DIRECTORIES.has(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const lines: string[] = [];
  for (let index = 0; index < visible.length; index++) {
    const entry = visible[index];
    const last = index === visible.length - 1;
    lines.push(`${prefix}${last ? '└── ' : '├── '}${entry.name}${entry.isDirectory() ? '/' : ''}`);
    if (entry.isDirectory()) {
      lines.push(...await buildFolderTree(path.join(root, entry.name), `${prefix}${last ? '    ' : '│   '}`, depth - 1));
    }
  }
  return lines;
}

function buildTreeFromPaths(paths: string[]): string {
  const top = new Map<string, string[]>();
  for (const p of paths) {
    const parts = p.split('/');
    if (parts[0].startsWith('.') || IGNORED_DIRECTORIES.has(parts[0])) continue;
    if (!top.has(parts[0])) top.set(parts[0], []);
    if (parts.length > 1) top.get(parts[0])!.push(parts.slice(1).join('/'));
  }
  const keys = Array.from(top.keys()).sort();
  const lines: string[] = [];
  keys.forEach((key, idx) => {
    const children = top.get(key) ?? [];
    const last = idx === keys.length - 1;
    lines.push(`${last ? '└── ' : '├── '}${key}${children.length ? '/' : ''}`);
    const uniqueSub = Array.from(new Set(children.map((c) => c.split('/')[0]))).sort().slice(0, 10);
    uniqueSub.forEach((sub, sIdx) => {
      const sLast = sIdx === uniqueSub.length - 1;
      lines.push(`${last ? '    ' : '│   '}${sLast ? '└── ' : '├── '}${sub}`);
    });
  });
  return lines.join('\n');
}

function summarizeSourceText(file: string, content: string): EntryPointSummary | null {
  if (!content.trim()) return null;
  const lines = content.split(/\r?\n/).slice(0, 60);
  const exportsList: string[] = [];
  const commandsList: string[] = [];

  for (const line of lines) {
    const expMatch = line.match(/export\s+(?:async\s+)?(?:function|class|const|interface|type)\s+([A-Za-z0-9_]+)/);
    if (expMatch) exportsList.push(expMatch[1]);
    const cmdMatch = line.match(/\.(?:option|command)\(\s*['"`]([^'"`]+)['"`]/);
    if (cmdMatch) commandsList.push(cmdMatch[1]);
  }

  const parts: string[] = [];
  if (exportsList.length) parts.push(`exports ${exportsList.slice(0, 5).join(', ')}`);
  if (commandsList.length) parts.push(`defines CLI options ${commandsList.slice(0, 4).join(', ')}`);
  if (!parts.length) {
    const firstComment = lines.find((l) => l.trim().startsWith('//') || l.trim().startsWith('#') || l.trim().startsWith('"""'));
    if (firstComment) parts.push(firstComment.replace(/^(\/\/|#|""")\s*/, '').trim().slice(0, 90));
    else parts.push(`${lines.length}+ lines`);
  }

  return { file, summary: parts.join('; ') };
}

async function detectInfrastructure(root: string): Promise<{ dockerfiles: string[]; ciWorkflows: string[] }> {
  const dockerfiles: string[] = [];
  for (const name of ['Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml']) {
    if (await exists(path.join(root, name))) dockerfiles.push(name);
  }

  const ciWorkflows: string[] = [];
  const workflowDir = path.join(root, '.github', 'workflows');
  try {
    const files = await fs.readdir(workflowDir);
    for (const file of files) {
      if (/\.(ya?ml)$/i.test(file)) ciWorkflows.push(`.github/workflows/${file}`);
    }
  } catch { /* no workflows */ }

  return { dockerfiles, ciWorkflows };
}

async function scanRemoteGitHubOnly(owner: string, repo: string): Promise<ProjectMetadata> {
  const gh = await fetchGitHubMetadata(owner, repo);
  const branch = gh?.defaultBranch ?? 'main';
  const [treePaths, pkgText, licenseText, envText, reqText, cargoText, goModText] = await Promise.all([
    fetchGitHubTree(owner, repo, branch),
    fetchGitHubRawFile(owner, repo, branch, 'package.json'),
    fetchGitHubRawFile(owner, repo, branch, 'LICENSE'),
    fetchGitHubRawFile(owner, repo, branch, '.env.example'),
    fetchGitHubRawFile(owner, repo, branch, 'requirements.txt'),
    fetchGitHubRawFile(owner, repo, branch, 'Cargo.toml'),
    fetchGitHubRawFile(owner, repo, branch, 'go.mod')
  ]);

  let pkg: Record<string, unknown> = {};
  if (pkgText) {
    try { pkg = JSON.parse(pkgText) as Record<string, unknown>; } catch { /* ignore */ }
  }

  const scripts = (typeof pkg.scripts === 'object' && pkg.scripts) ? (pkg.scripts as Record<string, string>) : {};
  let language = gh?.languages[0] ?? 'JavaScript';
  let packageManager = 'npm';
  let installCommand = 'npm install';
  let runCommand = 'npm start';

  if (treePaths.includes('tsconfig.json')) language = 'TypeScript';
  if (treePaths.includes('pnpm-lock.yaml')) { packageManager = 'pnpm'; installCommand = 'pnpm install'; }
  else if (treePaths.includes('yarn.lock')) { packageManager = 'yarn'; installCommand = 'yarn install'; }
  else if (treePaths.includes('bun.lockb')) { packageManager = 'bun'; installCommand = 'bun install'; }

  if (reqText) {
    language = 'Python'; packageManager = 'pip'; installCommand = 'pip install -r requirements.txt'; runCommand = 'python main.py';
  } else if (cargoText) {
    language = 'Rust'; packageManager = 'cargo'; installCommand = 'cargo build'; runCommand = 'cargo run';
  } else if (goModText) {
    language = 'Go'; packageManager = 'go modules'; installCommand = 'go mod download'; runCommand = 'go run .';
  } else if (Object.keys(scripts).length) {
    const script = scripts.start ? 'start' : scripts.dev ? 'dev' : scripts.build ? 'build' : null;
    if (script) runCommand = `${packageManager} run ${script}`;
  }

  const dependencies = [
    ...Object.keys((pkg.dependencies as Record<string, string> | undefined) ?? {}),
    ...Object.keys((pkg.devDependencies as Record<string, string> | undefined) ?? {})
  ].slice(0, 25);

  const envExample = envText
    .split(/\r?\n/)
    .filter((line) => /^[A-Z][A-Z0-9_]*\s*=/.test(line))
    .map((line) => line.split('=')[0].trim());

  const dockerfiles = treePaths.filter((p) => /^(Dockerfile|docker-compose\.ya?ml|compose\.ya?ml)$/i.test(p));
  const ciWorkflows = treePaths.filter((p) => p.startsWith('.github/workflows/') && /\.ya?ml$/i.test(p));

  const title = typeof pkg.name === 'string' ? pkg.name : repo;
  const description = (typeof pkg.description === 'string' && pkg.description) ? pkg.description : (gh?.description ?? '');

  return {
    title,
    description,
    tagline: description || `Built in ${language}`,
    owner,
    repo,
    remoteUrl: gh?.url ?? `https://github.com/${owner}/${repo}`,
    language,
    packageManager,
    dependencies,
    scripts,
    license: gh?.license || detectLicenseFromText(licenseText),
    installCommand,
    runCommand,
    envExample,
    dockerfiles,
    ciWorkflows,
    entryPoints: [],
    folderTree: buildTreeFromPaths(treePaths),
    github: gh ?? undefined
  };
}

export async function scanRepository(options: ScanOptions = {}): Promise<ProjectMetadata> {
  const parsedExplicit = options.githubRepo ? parseGitHubRepoInput(options.githubRepo) : null;
  if (options.remoteOnly && parsedExplicit) {
    return scanRemoteGitHubOnly(parsedExplicit.owner, parsedExplicit.repo);
  }

  const root = path.resolve(options.cwd ?? process.cwd());
  const git = parseGitHubRemote(await readText(path.join(root, '.git', 'config')));

  let pkg: Record<string, unknown> = {};
  const packageText = await readText(path.join(root, 'package.json'));
  if (packageText) {
    try { pkg = JSON.parse(packageText) as Record<string, unknown>; } catch { /* ignore malformed package */ }
  }

  const scripts = (typeof pkg.scripts === 'object' && pkg.scripts)
    ? (pkg.scripts as Record<string, string>)
    : {};

  let language = 'JavaScript';
  let packageManager = 'npm';
  let installCommand = 'npm install';
  let runCommand = 'npm start';

  if (await exists(path.join(root, 'tsconfig.json'))) language = 'TypeScript';
  if (await exists(path.join(root, 'pnpm-lock.yaml'))) { packageManager = 'pnpm'; installCommand = 'pnpm install'; }
  else if (await exists(path.join(root, 'yarn.lock'))) { packageManager = 'yarn'; installCommand = 'yarn install'; }
  else if (await exists(path.join(root, 'bun.lockb'))) { packageManager = 'bun'; installCommand = 'bun install'; }

  if (await exists(path.join(root, 'requirements.txt'))) {
    language = 'Python'; packageManager = 'pip'; installCommand = 'pip install -r requirements.txt'; runCommand = 'python main.py';
  } else if (await exists(path.join(root, 'pyproject.toml'))) {
    language = 'Python'; packageManager = 'uv / pip'; installCommand = 'pip install -e .'; runCommand = 'python -m app';
  } else if (await exists(path.join(root, 'Cargo.toml'))) {
    language = 'Rust'; packageManager = 'cargo'; installCommand = 'cargo build'; runCommand = 'cargo run';
  } else if (await exists(path.join(root, 'go.mod'))) {
    language = 'Go'; packageManager = 'go modules'; installCommand = 'go mod download'; runCommand = 'go run .';
  } else if (Object.keys(scripts).length) {
    const script = scripts.start ? 'start' : scripts.dev ? 'dev' : scripts.build ? 'build' : null;
    if (script) runCommand = `${packageManager} run ${script}`;
  }

  const dependencies = [
    ...Object.keys((pkg.dependencies as Record<string, string> | undefined) ?? {}),
    ...Object.keys((pkg.devDependencies as Record<string, string> | undefined) ?? {})
  ].slice(0, 25);

  const envText = await readText(path.join(root, '.env.example'));
  const envExample = envText.split(/\r?\n/)
    .filter((line) => /^[A-Z][A-Z0-9_]*\s*=/.test(line))
    .map((line) => line.split('=')[0].trim());

  const [{ dockerfiles, ciWorkflows }, folderLines, entryResults] = await Promise.all([
    detectInfrastructure(root),
    buildFolderTree(root),
    Promise.all(CANDIDATE_ENTRY_POINTS.map(async (rel) => {
      const full = path.join(root, rel);
      if (!(await exists(full))) return null;
      return summarizeSourceText(rel, await readText(full));
    }))
  ]);

  const entryPoints = entryResults.filter((item): item is EntryPointSummary => item !== null).slice(0, 5);

  const owner = parsedExplicit?.owner || git.owner;
  const repo = parsedExplicit?.repo || git.repo;
  const remoteUrl = parsedExplicit
    ? `https://github.com/${parsedExplicit.owner}/${parsedExplicit.repo}`
    : git.remoteUrl;

  const github = (options.includeGitHub !== false && owner && repo)
    ? (await fetchGitHubMetadata(owner, repo)) ?? undefined
    : undefined;

  const title = typeof pkg.name === 'string' ? pkg.name : (repo || path.basename(root));
  const localDesc = typeof pkg.description === 'string' ? pkg.description : '';
  const description = localDesc || github?.description || '';
  const license = await detectLicense(root);

  return {
    title,
    description,
    tagline: description || `Built in ${language}`,
    owner,
    repo,
    remoteUrl,
    language,
    packageManager,
    dependencies,
    scripts,
    license: license !== 'Not specified' ? license : (github?.license || 'Not specified'),
    installCommand,
    runCommand,
    envExample,
    dockerfiles,
    ciWorkflows,
    entryPoints,
    folderTree: folderLines.join('\n'),
    github
  };
}
