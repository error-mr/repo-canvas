import test from 'node:test';
import assert from 'node:assert/strict';
import { humanizeMarkdown } from '../dist/humanizer.js';
import { generateREADMEWithReport } from '../dist/generator.js';

test('humanizer strips AI buzzwords while preserving code blocks and links', () => {
  const input = [
    'In today\'s fast-paced software ecosystem, this cutting-edge tool seamlessly empowers developers to leverage robust workflows.',
    '',
    '```ts',
    'const robust = "seamless";',
    '```',
    '',
    'See [robust docs](https://example.com/seamless) and run `npm run leverage`.'
  ].join('\n');

  const result = humanizeMarkdown(input);
  assert.doesNotMatch(result.markdown, /In today's fast-paced/i);
  assert.doesNotMatch(result.markdown, /cutting-edge/i);
  assert.doesNotMatch(result.markdown, /seamlessly/i);
  assert.match(result.markdown, /const robust = "seamless";/);
  assert.match(result.markdown, /\[robust docs\]\(https:\/\/example\.com\/seamless\)/);
  assert.match(result.markdown, /`npm run leverage`/);
  assert.ok(result.changes.length >= 4);
});

test('generator weaves Creator Thoughts and GitHub PR commands into output', () => {
  const metadata = {
    title: 'repo-canvas',
    tagline: 'Human-sounding READMEs from your repo',
    description: 'Generates README files from local code and GitHub.',
    owner: 'error-mr',
    repo: 'repo-canvas',
    remoteUrl: 'https://github.com/error-mr/repo-canvas.git',
    language: 'TypeScript',
    packageManager: 'npm',
    dependencies: ['commander'],
    scripts: { dev: 'tsx src/server.ts', test: 'npm run build' },
    license: 'MIT',
    installCommand: 'npm install',
    runCommand: 'npm run dev',
    envExample: [],
    dockerfiles: ['Dockerfile'],
    ciWorkflows: ['.github/workflows/ci.yml'],
    entryPoints: [{ file: 'src/index.ts', summary: 'CLI entry' }],
    folderTree: '└── src/'
  };

  const answers = {
    title: 'repo-canvas',
    tagline: 'Human-sounding READMEs from your repo',
    description: 'Generates README files from local code and GitHub.',
    thoughts: {
      motivation: 'I built this because I wanted READMEs without paying for API keys.',
      keyDecision: 'Runs offline or syncs with free local coding agents.',
      caveats: 'Only tested on Node 20+.'
    },
    theme: 'Comprehensive Docs',
    badges: true,
    directoryTree: true,
    collapsible: true,
    contributors: false,
    showcase: false,
    humanize: true
  };

  const report = generateREADMEWithReport({ metadata, answers });
  assert.match(report.markdown, /## Why I Built This/);
  assert.match(report.markdown, /without paying for API keys/);
  assert.match(report.markdown, /## Available Scripts/);
  assert.match(report.markdown, /## Build & Deployment/);
  assert.match(report.markdown, /\.github\/workflows\/ci\.yml/);
  assert.ok(report.githubCommands.some((cmd) => cmd.includes('gh pr create --repo error-mr/repo-canvas')));
});
