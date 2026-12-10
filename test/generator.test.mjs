import test from 'node:test';
import assert from 'node:assert/strict';
import { generateREADME } from '../dist/generator.js';

const metadata = {
  title: 'canvas', tagline: 'Create beautiful READMEs', description: 'A README generator',
  owner: 'acme', repo: 'canvas', remoteUrl: 'https://github.com/acme/canvas.git',
  language: 'TypeScript', packageManager: 'npm', dependencies: ['commander'], license: 'MIT',
  installCommand: 'npm install', runCommand: 'npm start', envExample: ['TOKEN'], folderTree: '└── src/'
};

const answers = {
  title: 'canvas', tagline: 'Create beautiful READMEs', description: 'A README generator',
  theme: 'Visual Hero', badges: true, directoryTree: true, collapsible: true,
  contributors: true, showcase: true
};

test('generator creates badge, tree, details, contributors, and demo sections', () => {
  const markdown = generateREADME({ metadata, answers });
  assert.match(markdown, /<div align="center">/);
  assert.match(markdown, /github\/stars\/acme\/canvas/);
  assert.match(markdown, /```text/);
  assert.match(markdown, /<details>/);
  assert.match(markdown, /contrib\.rocks/);
  assert.match(markdown, /## Demo/);
  assert.match(markdown, /MIT/);
});

test('minimal theme does not create a centered hero', () => {
  const markdown = generateREADME({ metadata, answers: { ...answers, theme: 'Minimalist', badges: false } });
  assert.doesNotMatch(markdown, /<div align="center">/);
  assert.doesNotMatch(markdown, /img\.shields\.io/);
  assert.match(markdown, /^# canvas/m);
});
