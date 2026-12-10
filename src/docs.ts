import fs from 'node:fs/promises';
import path from 'node:path';
import { humanizeMarkdown } from './humanizer.js';
import type { CompletenessCheckItem, RepositoryMetadata } from './types.js';

export function buildClickableMermaid(metadata: RepositoryMetadata): string {
  const modules = metadata.modules ?? [];
  const edges = metadata.edges ?? [];
  const repoSlug = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : '';
  const branch = metadata.github?.defaultBranch ?? 'main';

  const makeLink = (file: string) =>
    repoSlug
      ? `https://github.com/${repoSlug}/blob/${encodeURIComponent(branch)}/${file}`
      : `./${file}`;

  if (!modules.length) {
    return [
      '```mermaid',
      'flowchart TB',
      `  Root["${metadata.title}"]`,
      `  Install["${metadata.installCommand}"]`,
      `  Run["${metadata.runCommand}"]`,
      '  Root --> Install --> Run',
      repoSlug ? `  click Root "https://github.com/${repoSlug}" "Open repository on GitHub"` : '',
      '```'
    ].filter(Boolean).join('\n');
  }

  const lines: string[] = ['```mermaid', 'flowchart TB'];
  let selected = modules;
  if (modules.length > 12) {
    const degree = new Map<string, number>();
    for (const edge of edges) {
      degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
      degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
    }
    const ranked = [...modules].sort((a, b) => {
      const aScore = (degree.get(a.id) ?? 0) * 3 + (a.group === 'entry' ? 6 : a.group === 'infra' ? 3 : 0);
      const bScore = (degree.get(b.id) ?? 0) * 3 + (b.group === 'entry' ? 6 : b.group === 'infra' ? 3 : 0);
      return bScore - aScore;
    });
    const topIds = new Set(ranked.slice(0, 12).map((m) => m.id));
    selected = modules.filter((m) => topIds.has(m.id));
  }
  const selectedIds = new Set(selected.map((m) => m.id));

  for (const mod of selected) {
    const safeLabel = `${mod.label}\\n${mod.role.slice(0, 52)}`.replace(/"/g, "'");
    lines.push(`  ${mod.id}["${safeLabel}"]`);
  }

  let edgeCount = 0;
  for (const edge of edges) {
    if (selectedIds.has(edge.from) && selectedIds.has(edge.to)) {
      lines.push(`  ${edge.from} --> ${edge.to}`);
      edgeCount++;
    }
  }

  if (edgeCount === 0 && selected.length > 1) {
    for (let i = 0; i < selected.length - 1; i++) {
      lines.push(`  ${selected[i].id} --> ${selected[i + 1].id}`);
    }
  }

  for (const mod of selected) {
    lines.push(`  click ${mod.id} "${makeLink(mod.file)}" "Open ${mod.file}"`);
  }

  lines.push('```');
  return lines.join('\n');
}

export async function checkReadmeCompleteness(
  markdown: string,
  metadata: RepositoryMetadata,
  cwd = process.cwd()
): Promise<CompletenessCheckItem[]> {
  const checks: CompletenessCheckItem[] = [];

  checks.push({
    id: 'heading',
    label: 'Project heading & overview',
    status: /^#\s+\S+/m.test(markdown) ? 'pass' : 'warn',
    detail: /^#\s+\S+/m.test(markdown) ? 'Top-level H1 heading present.' : 'Missing top-level # Title heading.'
  });

  const hasInstall = /##\s+(Installation|Quick Start|Getting Started)/i.test(markdown) && /```/.test(markdown);
  checks.push({
    id: 'install',
    label: 'Installation & run commands',
    status: hasInstall ? 'pass' : 'warn',
    detail: hasInstall ? 'Fenced installation command block found.' : 'Add an Installation or Quick Start section with runnable commands.'
  });

  const hasPowerShell = /powershell|Set-Location|npx github:/i.test(markdown);
  checks.push({
    id: 'powershell',
    label: 'Windows PowerShell quick-start',
    status: hasPowerShell ? 'pass' : 'warn',
    detail: hasPowerShell ? 'Windows PowerShell install snippet included.' : 'Enable PowerShell snippet for Windows users.'
  });

  const hasLicense = metadata.license === 'Not specified' || new RegExp(metadata.license, 'i').test(markdown);
  checks.push({
    id: 'license',
    label: 'License attribution',
    status: hasLicense && metadata.license !== 'Not specified' ? 'pass' : 'warn',
    detail: metadata.license !== 'Not specified'
      ? `Documents ${metadata.license} license.`
      : 'No LICENSE file detected in repository.'
  });

  // Check relative file links in Markdown and Mermaid click directives
  const relMatches = new Set<string>();
  for (const m of markdown.matchAll(/\]\((\.[^)#\s]+|LICENSE|assets\/[^)#\s]+|public\/[^)#\s]+)\)/g)) {
    relMatches.add(m[1].replace(/^\.\//, ''));
  }
  for (const m of markdown.matchAll(/click\s+\S+\s+"(\.[^"]+)"/g)) {
    relMatches.add(m[1].replace(/^\.\//, ''));
  }

  const missingFiles: string[] = [];
  for (const rel of relMatches) {
    try {
      await fs.access(path.resolve(cwd, rel));
    } catch {
      missingFiles.push(rel);
    }
  }

  checks.push({
    id: 'links',
    label: 'Relative file & asset links',
    status: missingFiles.length === 0 ? 'pass' : 'warn',
    detail: missingFiles.length === 0
      ? `Verified ${relMatches.size} relative file link(s).`
      : `Missing local file(s): ${missingFiles.slice(0, 4).join(', ')}`
  });

  if (metadata.envExample.length > 0) {
    const missingEnv = metadata.envExample.filter((name) => !markdown.includes(name));
    checks.push({
      id: 'env',
      label: 'Environment variable docs',
      status: missingEnv.length === 0 ? 'pass' : 'warn',
      detail: missingEnv.length === 0
        ? `All ${metadata.envExample.length} .env.example variables documented.`
        : `Missing .env.example vars: ${missingEnv.join(', ')}`
    });
  }

  const humanizeCheck = humanizeMarkdown(markdown);
  checks.push({
    id: 'humanizer',
    label: 'blader/humanizer prose check',
    status: humanizeCheck.changes.length === 0 ? 'pass' : 'warn',
    detail: humanizeCheck.changes.length === 0
      ? 'Zero AI cliché patterns detected.'
      : `${humanizeCheck.changes.length} AI phrasing pattern(s) still present.`
  });

  return checks;
}

export function generateContributing(metadata: RepositoryMetadata): string {
  const testCmd = metadata.scripts.test ? `${metadata.packageManager} run test` : metadata.runCommand;
  const lintCmd = metadata.scripts.lint ? `${metadata.packageManager} run lint` : '';
  const slug = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : metadata.title;

  return [
    `# Contributing to ${metadata.title}`,
    '',
    `Thanks for taking the time to improve ${slug}.`,
    '',
    '## Local Setup',
    '',
    '```bash',
    metadata.installCommand,
    testCmd,
    lintCmd,
    '```'.replace(/^/, ''),
    '',
    '## Pull Request Checklist',
    '',
    '- Open an issue first if you are proposing a major behavior change.',
    '- Keep changes focused and add or update tests when modifying core logic.',
    `- Run \`${testCmd}\` before pushing your branch.`,
    '',
    '## Code Style',
    '',
    `- Primary language: **${metadata.language}** (${metadata.packageManager}).`,
    '- Keep documentation plain, specific, and accurate.',
    ''
  ].filter((line, idx, arr) => !(line === '' && arr[idx - 1] === '')).join('\n');
}

export function generateChangelog(metadata: RepositoryMetadata): string {
  const commits = metadata.gitHistory ?? [];
  const release = metadata.github?.latestRelease || 'Unreleased';

  const lines = [
    '# Changelog',
    '',
    `## ${release}`,
    ''
  ];

  if (commits.length) {
    for (const c of commits.slice(0, 12)) {
      const prefix = c.date ? `${c.date} — ` : '';
      const sha = c.sha ? ` (\`${c.sha}\`)` : '';
      lines.push(`- ${prefix}${c.message}${sha}`);
    }
  } else {
    lines.push('- Initial project setup and documentation.');
  }

  lines.push('');
  return lines.join('\n');
}

export function generateGitHubActionWorkflow(metadata: RepositoryMetadata): string {
  const nodeVersion = '22';
  return `name: Sync README with repo-canvas

on:
  push:
    branches: [main]
    paths:
      - 'src/**'
      - 'package.json'
      - '.env.example'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  update-readme:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '${nodeVersion}'

      - name: Install dependencies
        run: ${metadata.installCommand}

      - name: Run repository checks
        run: ${metadata.scripts.test ? `${metadata.packageManager} run test` : metadata.runCommand}

      - name: Verify README links & completeness
        run: npx repo-canvas --check --offline
`;
}
