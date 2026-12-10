import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { scanRepository } from '../dist/scanner.js';

async function fixture(files) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-canvas-'));
  await Promise.all(Object.entries(files).map(async ([name, content]) => {
    const file = path.join(root, name);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, content, 'utf8');
  }));
  return root;
}

test('scanner detects GitHub metadata and ignores hidden/generated directories', async () => {
  const root = await fixture({
    'package.json': JSON.stringify({ name: 'demo-cli', description: 'A demo CLI', scripts: { start: 'node index.js' }, dependencies: { commander: '^1.0.0' } }),
    '.git/config': '[remote "origin"]\n\turl = https://github.com/acme/demo-cli.git\n',
    'LICENSE': 'MIT License\nPermission is hereby granted, free of charge.',
    '.env.example': 'API_KEY=\nPORT=3000\n',
    'src/index.js': 'console.log("demo")',
    'node_modules/ignored.txt': 'ignored',
    '.hidden/ignored.txt': 'ignored'
  });

  const metadata = await scanRepository({ cwd: root });
  assert.equal(metadata.owner, 'acme');
  assert.equal(metadata.repo, 'demo-cli');
  assert.equal(metadata.title, 'demo-cli');
  assert.equal(metadata.language, 'JavaScript');
  assert.equal(metadata.packageManager, 'npm');
  assert.equal(metadata.license, 'MIT');
  assert.deepEqual(metadata.envExample, ['API_KEY', 'PORT']);
  assert.deepEqual(metadata.dependencies, ['commander']);
  assert.match(metadata.folderTree, /src/);
  assert.doesNotMatch(metadata.folderTree, /node_modules|\.hidden/);
});

test('scanner detects Python metadata', async () => {
  const root = await fixture({
    'requirements.txt': 'fastapi\nuvicorn\n',
    'main.py': 'print("hello")'
  });
  const metadata = await scanRepository({ cwd: root });
  assert.equal(metadata.language, 'Python');
  assert.equal(metadata.packageManager, 'pip');
  assert.equal(metadata.installCommand, 'pip install -r requirements.txt');
});

test('scanner builds architecture modules and edges across root and subdirectories', async () => {
  const root = await fixture({
    'package.json': JSON.stringify({ name: 'multi-dir', scripts: { dev: 'tsx server.ts' } }),
    'server.ts': "import { checkUrl } from './server/urlSafety.js';\nexport const port = 3000;\n",
    'server/urlSafety.ts': 'export function checkUrl(u: string) { return u; }\n',
    'src/App.tsx': "import { analyzeCode } from './engine/analyzer';\nexport function App() { return analyzeCode(); }\n",
    'src/engine/analyzer.ts': 'export function analyzeCode() { return []; }\n'
  });
  const metadata = await scanRepository({ cwd: root });
  const files = metadata.modules.map((m) => m.file);
  assert.ok(files.includes('server.ts'));
  assert.ok(files.includes('server/urlSafety.ts'));
  assert.ok(files.includes('src/engine/analyzer.ts'));
  assert.ok(metadata.edges.some((e) => e.from === 'server_ts' && e.to === 'server_urlSafety_ts'));
  assert.ok(metadata.edges.some((e) => e.from === 'src_App_tsx' && e.to === 'src_engine_analyzer_ts'));
});
