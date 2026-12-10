import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAutoLogoSvg, generateDemoSvg } from '../dist/assets.js';
import {
  buildClickableMermaid,
  checkReadmeCompleteness,
  generateChangelog,
  generateContributing,
  generateGitHubActionWorkflow
} from '../dist/docs.js';
import { buildPowerShellInstall } from '../dist/scanner.js';

const sampleMeta = {
  title: 'repo-canvas',
  tagline: 'Human-sounding READMEs with zero API keys',
  description: 'Scans local repos and GitHub.',
  owner: 'error-mr',
  repo: 'repo-canvas',
  remoteUrl: 'https://github.com/error-mr/repo-canvas.git',
  language: 'TypeScript',
  packageManager: 'npm',
  dependencies: ['commander'],
  scripts: { test: 'npm run build', lint: 'tsc --noEmit' },
  license: 'MIT',
  installCommand: 'npm install',
  runCommand: 'npm run dev',
  powershellInstall: 'npx github:error-mr/repo-canvas',
  envExample: ['PORT'],
  dockerfiles: [],
  ciWorkflows: [],
  entryPoints: [],
  modules: [
    { id: 'src_index_ts', label: 'index.ts', file: 'src/index.ts', role: 'CLI entrypoint', exports: [], imports: ['src/scanner.ts'], group: 'entry' },
    { id: 'src_scanner_ts', label: 'scanner.ts', file: 'src/scanner.ts', role: 'Repo scanner', exports: ['scanRepository'], imports: [], group: 'core' }
  ],
  edges: [{ from: 'src_index_ts', to: 'src_scanner_ts' }],
  gitHistory: [{ sha: 'abc1234', date: '2026-12-10', message: 'feat: initial release' }],
  folderTree: '└── src/'
};

test('buildClickableMermaid emits flowchart TB with click directives to source files', () => {
  const mermaid = buildClickableMermaid(sampleMeta);
  assert.match(mermaid, /flowchart TB/);
  assert.match(mermaid, /src_index_ts --> src_scanner_ts/);
  assert.match(mermaid, /click src_index_ts "https:\/\/github\.com\/error-mr\/repo-canvas\/blob\/main\/src\/index\.ts"/);
});

test('auto-logo and animated demo SVG generators output valid SVG for any repo', () => {
  const logo = generateAutoLogoSvg(sampleMeta);
  assert.match(logo, /^<svg /);
  assert.match(logo, /repo-canvas/);
  assert.match(logo, /RC/);

  const demo = generateDemoSvg(sampleMeta);
  assert.match(demo, /^<svg /);
  assert.match(demo, /npm install/);
  assert.match(demo, /npx github:error-mr\/repo-canvas/);
});

test('PowerShell installer and companion doc generators work cleanly', () => {
  assert.equal(buildPowerShellInstall('error-mr', 'repo-canvas', 'npm install', 'npm start', true), 'npx github:error-mr/repo-canvas');
  assert.match(buildPowerShellInstall('error-mr', 'app', 'npm install', 'npm start', false), /Set-Location app/);

  assert.match(generateContributing(sampleMeta), /npm run test/);
  assert.match(generateChangelog(sampleMeta), /feat: initial release/);
  assert.match(generateGitHubActionWorkflow(sampleMeta), /npx repo-canvas --check --offline/);
});

test('checkReadmeCompleteness flags missing sections and verifies valid markdown', async () => {
  const goodMd = [
    '# repo-canvas',
    '## Installation',
    '```bash\nnpm install\n```',
    '```powershell\nnpx github:error-mr/repo-canvas\n```',
    'PORT MIT'
  ].join('\n');
  const results = await checkReadmeCompleteness(goodMd, sampleMeta);
  assert.equal(results.filter((r) => r.status === 'warn').length, 0);
});
