import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGitHubSyncCommands, parseGitHubRepoInput } from '../dist/github.js';
import { buildAgentPrompt, FREE_AGENT_CATALOG } from '../dist/ai.js';

test('parseGitHubRepoInput handles slugs, HTTPS URLs, and SSH remotes', () => {
  assert.deepEqual(parseGitHubRepoInput('error-mr/repo-canvas'), { owner: 'error-mr', repo: 'repo-canvas' });
  assert.deepEqual(parseGitHubRepoInput('https://github.com/blader/humanizer'), { owner: 'blader', repo: 'humanizer' });
  assert.deepEqual(parseGitHubRepoInput('git@github.com:error-mr/repo-canvas.git'), { owner: 'error-mr', repo: 'repo-canvas' });
  assert.equal(parseGitHubRepoInput('not-a-repo'), null);
});

test('free agent catalog includes OpenCode free plan, Antigravity, Gemini CLI, Aider, Goose, and Ollama', () => {
  const ids = FREE_AGENT_CATALOG.map((a) => a.id);
  for (const required of ['opencode', 'antigravity', 'gemini', 'aider', 'goose', 'claude', 'codex', 'gh copilot', 'ollama']) {
    assert.ok(ids.includes(required), `Missing free agent: ${required}`);
  }
});

test('buildAgentPrompt includes Creator Thoughts and blader/humanizer rules without API keys', () => {
  const prompt = buildAgentPrompt(
    {
      title: 'demo',
      description: 'desc',
      tagline: 'tag',
      owner: 'error-mr',
      repo: 'demo',
      remoteUrl: '',
      language: 'TypeScript',
      packageManager: 'npm',
      dependencies: [],
      scripts: {},
      license: 'MIT',
      installCommand: 'npm install',
      runCommand: 'npm start',
      envExample: [],
      dockerfiles: [],
      ciWorkflows: [],
      entryPoints: [],
      folderTree: ''
    },
    {
      title: 'demo',
      tagline: 'tag',
      description: 'desc',
      thoughts: { motivation: 'Built for speed', keyDecision: 'Zero deps', caveats: '' },
      theme: 'Minimalist',
      badges: false,
      directoryTree: false,
      collapsible: false,
      contributors: false,
      showcase: false,
      humanize: true
    },
    '# demo'
  );
  assert.match(prompt, /blader\/humanizer/);
  assert.match(prompt, /Built for speed/);
  assert.doesNotMatch(prompt, /OPENAI_API_KEY/);
  assert.ok(buildGitHubSyncCommands('error-mr', 'demo').length >= 4);
});
