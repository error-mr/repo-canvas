import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { scanRepository } from '../dist/scanner.js';
import { buildAdaptiveStudyQuestions } from '../dist/study.js';
import { loadRepoProfile, saveRepoProfile } from '../dist/profile.js';
import { generateREADME } from '../dist/generator.js';
import { buildAgentPrompt } from '../dist/ai.js';

async function fixture(files) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-canvas-study-'));
  await Promise.all(Object.entries(files).map(async ([name, content]) => {
    const file = path.join(root, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content, 'utf8');
  }));
  return root;
}

test('studyRepositoryCode detects zero-dep modules, security guardrails, and pitches adaptive questions', async () => {
  const longZeroDep = [
    'export function buildZipArchive(entries: string[]): Uint8Array {',
    ...Array.from({ length: 40 }, (_, i) => `  const step${i} = entries.length + ${i};`),
    '  return new Uint8Array([step0]);',
    '}'
  ].join('\n');

  const secFile = [
    'export function validateTarget(url: string) {',
    '  if (url.includes("127.0.0.1") || url.includes("169.254")) throw new Error("SSRF blocked");',
    '  const headers = ["Strict-Transport-Security", "Content-Security-Policy"];',
    '  return headers;',
    '}'
  ].join('\n');

  const root = await fixture({
    'package.json': JSON.stringify({ name: 'sec-bench', dependencies: { react: '^19.0.0' } }),
    'src/engine/zipBuilder.ts': longZeroDep,
    'server/urlSafety.ts': secFile,
    'src/components/CodeWatchPane.tsx': 'export function CodeWatchPane() { return "Turbo Allow Fix"; }\n',
    'src/engine/engine.test.ts': 'import test from "node:test";\ntest("ok", () => {});\n'
  });

  const meta = await scanRepository({ cwd: root, includeGitHub: false });
  assert.ok(meta.study);
  assert.match(meta.study.topic, /Security/i);
  assert.ok(meta.study.zeroDepModules.some((m) => m.file === 'src/engine/zipBuilder.ts'));
  assert.ok(meta.study.patterns.some((p) => p.category === 'security'));
  assert.equal(meta.study.recommendedStyle, 'Dark-mode Interactive Showcase');

  const questions = buildAdaptiveStudyQuestions(meta, meta.study);
  assert.equal(questions.filter((q) => q.tier === 'core').length, 5);
  assert.equal(questions.filter((q) => q.tier === 'deep').length, 7);
  assert.ok(questions.some((q) => /Dark-mode Interactive Showcase/.test(q.question)));

  const md = generateREADME({
    metadata: meta,
    answers: {
      title: 'sec-bench',
      tagline: 'Watch code in real time',
      description: 'Local security workbench.',
      thoughts: { motivation: 'Catch bugs early.', keyDecision: 'Zero compression SDKs.', caveats: 'Node 20+' },
      uniqueness: {
        stylePreset: 'Dark-mode Interactive Showcase',
        voice: 'Direct builder voice',
        topHighlight: 'Intent-based Aim checking plus Turbo auto-patching',
        spotlightModules: ['src/engine/zipBuilder.ts'],
        customDifferentiators: ['Zero external compression dependencies'],
        includeComparisonTable: true,
        includeDesignDecisions: true,
        includeUnderTheHood: true
      },
      theme: 'Visual Hero',
      badges: false,
      directoryTree: false,
      collapsible: false,
      contributors: false,
      showcase: true,
      demoSvg: true
    }
  });

  assert.match(md, /## What Makes This Different/);
  assert.match(md, /## Design Decisions & Why I Built This/);
  assert.match(md, /## Under the Hood/);
  assert.match(md, /zipBuilder\.ts/);

  const agentPrompt = buildAgentPrompt(meta, {
    title: 'sec-bench',
    tagline: 'Watch code',
    description: 'Local security workbench',
    uniqueness: { stylePreset: 'Dark-mode Interactive Showcase', topHighlight: 'Turbo auto-patching' },
    theme: 'Visual Hero',
    badges: false,
    directoryTree: false,
    collapsible: false,
    contributors: false,
    showcase: false
  }, md);
  assert.match(agentPrompt, /Code-pattern & creativity dossier:/);
  assert.match(agentPrompt, /zipBuilder\.ts/);
});

test('saveRepoProfile and loadRepoProfile round-trip .repo-canvas.json cleanly', async () => {
  const root = await fixture({ 'package.json': '{"name":"p"}' });
  await saveRepoProfile(root, 'error-mr/repo-canvas', {
    title: 'repo-canvas',
    tagline: 'Human READMEs',
    description: 'Scans code',
    theme: 'Visual Hero',
    badges: true,
    directoryTree: true,
    collapsible: false,
    contributors: true,
    showcase: true
  });

  const loaded = await loadRepoProfile(root);
  assert.ok(loaded);
  assert.equal(loaded.repoSlug, 'error-mr/repo-canvas');
  assert.equal(loaded.answers.title, 'repo-canvas');
});
