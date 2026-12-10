import fs from 'node:fs/promises';
import path from 'node:path';

export interface ScanOptions { cwd?: string }

export interface RepositoryMetadata {
  title: string;
  description: string;
  tagline: string;
  owner: string;
  repo: string;
  remoteUrl: string;
  language: string;
  packageManager: string;
  dependencies: string[];
  license: string;
  installCommand: string;
  runCommand: string;
  envExample: string[];
  folderTree: string;
}

const IGNORED_DIRECTORIES = new Set(['node_modules', '.git', 'dist', 'coverage', '.next', '.turbo', 'build']);

async function exists(filePath: string): Promise<boolean> {
  try { await fs.access(filePath); return true; } catch { return false; }
}

async function readText(filePath: string): Promise<string> {
  try { return await fs.readFile(filePath, 'utf8'); } catch { return ''; }
}

function parseGitHubRemote(config: string): { owner: string; repo: string; remoteUrl: string } {
  const remoteMatch = config.match(/url\s*=\s*(\S+)/); // first remote URL
  if (!remoteMatch) return { owner: '', repo: '', remoteUrl: '' };
  const remoteUrl = remoteMatch[1];
  const githubMatch = remoteUrl.match(/(?:github\.com[/:])([^/]+)\/([^/\s]+?)(?:\.git)?$/i);
  if (!githubMatch) return { owner: '', repo: '', remoteUrl };
  return { owner: githubMatch[1], repo: githubMatch[2].replace(/\.git$/, ''), remoteUrl };
}

async function detectLicense(root: string): Promise<string> {
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING']) {
    const file = path.join(root, name);
    if (!(await exists(file))) continue;
    const text = await readText(file);
    if (/MIT License|Permission is hereby granted, free of charge/i.test(text)) return 'MIT';
    if (/Apache License/i.test(text)) return 'Apache-2.0';
    if (/GNU GENERAL PUBLIC LICENSE|GPL/i.test(text)) return 'GPL-3.0';
    if (/ISC License/i.test(text)) return 'ISC';
    if (/Mozilla Public License/i.test(text)) return 'MPL-2.0';
    return 'Custom';
  }
  return 'Not specified';
}

async function buildFolderTree(root: string, prefix = '', depth = 3): Promise<string[]> {
  if (depth < 0) return [];
  let entries: Awaited<ReturnType<typeof fs.readdir>> = [];
  try {
    entries = await fs.readdir(root, { withFileTypes: true }) as Awaited<ReturnType<typeof fs.readdir>>;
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

export async function scanRepository(options: ScanOptions = {}): Promise<RepositoryMetadata> {
  const root = path.resolve(options.cwd ?? process.cwd());
  const git = parseGitHubRemote(await readText(path.join(root, '.git', 'config')));

  let pkg: Record<string, unknown> = {};
  const packageText = await readText(path.join(root, 'package.json'));
  if (packageText) {
    try { pkg = JSON.parse(packageText) as Record<string, unknown>; } catch { /* ignore malformed package */ }
  }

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
  } else if (await exists(path.join(root, 'Cargo.toml'))) {
    language = 'Rust'; packageManager = 'cargo'; installCommand = 'cargo build'; runCommand = 'cargo run';
  } else if (await exists(path.join(root, 'go.mod'))) {
    language = 'Go'; packageManager = 'go modules'; installCommand = 'go mod download'; runCommand = 'go run .';
  } else if (typeof pkg.scripts === 'object' && pkg.scripts) {
    const scripts = pkg.scripts as Record<string, string>;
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

  const title = typeof pkg.name === 'string' ? pkg.name : path.basename(root);
  const description = typeof pkg.description === 'string' ? pkg.description : '';

  return {
    title,
    description,
    tagline: description || 'A modern open-source project',
    owner: git.owner,
    repo: git.repo,
    remoteUrl: git.remoteUrl,
    language,
    packageManager,
    dependencies,
    license: await detectLicense(root),
    installCommand,
    runCommand,
    envExample,
    folderTree: (await buildFolderTree(root)).join('\n')
  };
}
