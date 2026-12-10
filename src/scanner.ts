import fs from 'node:fs/promises';
import path from 'node:path';

export interface ScanOptions {
  cwd?: string;
}

const IGNORE = new Set(['node_modules', '.git', 'dist', 'coverage']);

async fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readText(filePath: string): Promise<string> {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch {
    return '';
  }
}

function parseGitRemote(config: string): { owner: string; repo: string; remoteUrl: string } {
  const match = config.match(/url\s*=\s*(?:git@[^:]+:|https?:\/\/[^/]+\/)([^/]+)\/([^\s]+?)(?:\.git)?\s*$/m);
  if (!match) return { owner: '', repo: '', remoteUrl: '' };
  return { owner: match[1], repo: match[2].replace(/\.git$/, ''), remoteUrl: match[0].split('=').at(-1)?.trim() ?? '' };
}

async function detectLicense(root: string): Promise<string> {
  const licensePath = path.join(root, 'LICENSE');
  if (!(await fileExists(licensePath)) && !(await fileExists(path.join(root, 'LICENSE.md')))) return 'MIT';
  const text = await readText(await fileExists(licensePath) ? licensePath : path.join(root, 'LICENSE.md'));
  if (/Apache License/i.test(text)) return 'Apache-2.0';
  if (/GNU GENERAL PUBLIC LICENSE|GPL/i.test(text)) return 'GPL-3.0';
  if (/ISC License/i.test(text)) return 'ISC';
  if (/MIT License/i.test(text)) return 'MIT';
  return 'Custom';
}

async function buildTree(root: string, prefix = '', depth = 3): Promise<string[]> {
  if (depth < 0) return [];
  const entries = (await fs.readdir(root, { withFileTypes: true }))
    .filter((entry) => !entry.name.startsWith('.') && !IGNORE.has(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const lines: string[] = [];
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    const last = index === entries.length - 1;
    lines.push(`${prefix}${last ? '└── ' : '├── '}${entry.name}${entry.isDirectory() ? '/' : ''}`);
    if (entry.isDirectory()) {
      lines.push(...await buildTree(path.join(root, entry.name), `${prefix}${last ? '    ' : '│   '}`, depth - 1));
    }
  }
  return lines;
}

export async function scanRepository(options: ScanOptions = {}) {
  const root = path.resolve(options.cwd ?? process.cwd());
  const packageText = await readText(path.join(root, 'package.json'));
  let pkg: Record<string, unknown> = {};
  try { pkg = packageText ? JSON.parse(packageText) : {}; } catch { /* package.json is optional */ }

  const gitConfig = await readText(path.join(root, '.git', 'config'));
  const git = parseGitRemote(gitConfig);
  const dependencyMap = pkg.dependencies as Record<string, string> | undefined;
  const devDependencyMap = pkg.devDependencies as Record<string, string> | undefined;
  const dependencies = [...Object.keys(dependencyMap ?? {}), ...Object.keys(devDependencyMap ?? {})].slice(0, 20);

  let language = 'TypeScript';
  let packageManager = 'npm';
  let installCommand = 'npm install';
  let runCommand = 'npm start';

  if (await fileExists(path.join(root, 'pnpm-lock.yaml'))) { packageManager = 'pnpm'; installCommand = 'pnpm install'; runCommand = 'pnpm start'; }
  else if (await fileExists(path.join(root, 'yarn.lock'))) { packageManager = 'yarn'; installCommand = 'yarn install'; runCommand = 'yarn start'; }
  else if (await fileExists(path.join(root, 'package-lock.json'))) { packageManager = 'npm'; }

  if (await fileExists(path.join(root, 'requirements.txt'))) {
    language = 'Python'; packageManager = 'pip'; installCommand = 'pip install -r requirements.txt'; runCommand = 'python main.py';
  } else if (await fileExists(path.join(root, 'Cargo.toml'))) {
    language = 'Rust'; packageManager = 'cargo'; installCommand = 'cargo build'; runCommand = 'cargo run';
  } else if (await fileExists(path.join(root, 'go.mod'))) {
    language = 'Go'; packageManager = 'go modules'; installCommand = 'go mod download'; runCommand = 'go run .';
  } else if (typeof pkg.scripts === 'object' && pkg.scripts) {
    const scripts = pkg.scripts as Record<string, string>;
    runCommand = `${packageManager} run ${scripts.start ? 'start' : scripts.dev ? 'dev' : 'build'}`;
  }

  const envText = await readText(path.join(root, '.env.example'));
  const envExample = envText
    .split(/\r?\n/)
    .filter((line) => /^[A-Z][A-Z0-9_]*\s*=/.test(line))
    .map((line) => line.split('=')[0].trim());

  const tree = (await buildTree(root)).join('\n');
  const title = typeof pkg.name === 'string' ? pkg.name : path.basename(root);

  return {
    title,
    description: typeof pkg.description === 'string' ? pkg.description : '',
    tagline: typeof pkg.description === 'string' ? pkg.description : 'A modern open-source project',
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
    folderTree: tree
  };
}
