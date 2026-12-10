import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { scanRepository } from './scanner.js';
import { generateREADMEWithReport } from './generator.js';
import { buildAgentPrompt, buildCliCommandPreview, delegateREADME, prepareHandoff, probeAgents } from './ai.js';
import { createHandoffPrompt } from './handoff.js';
import { humanizeMarkdown } from './humanizer.js';
import type { AgentId, HandoffIde, PromptAnswers, RepositoryMetadata, Theme } from './types.js';

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body)
  });
  res.end(body);
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > 1024 * 1024) {
      throw new Error('Request body too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function normalizeMetadata(input: unknown, fallback: RepositoryMetadata): RepositoryMetadata {
  const obj = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const str = (key: keyof RepositoryMetadata, def: string) =>
    typeof obj[key] === 'string' ? (obj[key] as string) : def;
  const arr = (key: keyof RepositoryMetadata, def: string[]) =>
    Array.isArray(obj[key]) ? (obj[key] as unknown[]).map((v) => String(v)) : def;

  return {
    title: str('title', fallback.title),
    description: str('description', fallback.description),
    tagline: str('tagline', fallback.tagline),
    owner: str('owner', fallback.owner),
    repo: str('repo', fallback.repo),
    remoteUrl: str('remoteUrl', fallback.remoteUrl),
    language: str('language', fallback.language),
    packageManager: str('packageManager', fallback.packageManager),
    dependencies: arr('dependencies', fallback.dependencies),
    scripts: (typeof obj.scripts === 'object' && obj.scripts !== null)
      ? (obj.scripts as Record<string, string>)
      : fallback.scripts,
    license: str('license', fallback.license),
    installCommand: str('installCommand', fallback.installCommand),
    runCommand: str('runCommand', fallback.runCommand),
    envExample: arr('envExample', fallback.envExample),
    dockerfiles: arr('dockerfiles', fallback.dockerfiles),
    ciWorkflows: arr('ciWorkflows', fallback.ciWorkflows),
    entryPoints: Array.isArray(obj.entryPoints)
      ? (obj.entryPoints as RepositoryMetadata['entryPoints'])
      : fallback.entryPoints,
    folderTree: str('folderTree', fallback.folderTree),
    github: (typeof obj.github === 'object' && obj.github !== null)
      ? (obj.github as RepositoryMetadata['github'])
      : fallback.github
  };
}

function normalizeAnswers(input: unknown, metadata: RepositoryMetadata): PromptAnswers {
  const obj = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const validThemes: Theme[] = ['Visual Hero', 'Minimalist', 'Comprehensive Docs'];
  const theme = validThemes.includes(obj.theme as Theme) ? (obj.theme as Theme) : 'Visual Hero';
  const thoughtsObj = (typeof obj.thoughts === 'object' && obj.thoughts !== null
    ? obj.thoughts
    : {}) as Record<string, unknown>;

  return {
    title: typeof obj.title === 'string' ? obj.title : metadata.title,
    tagline: typeof obj.tagline === 'string' ? obj.tagline : metadata.tagline,
    description: typeof obj.description === 'string' ? obj.description : metadata.description,
    thoughts: {
      motivation: typeof thoughtsObj.motivation === 'string' ? thoughtsObj.motivation : '',
      keyDecision: typeof thoughtsObj.keyDecision === 'string' ? thoughtsObj.keyDecision : '',
      caveats: typeof thoughtsObj.caveats === 'string' ? thoughtsObj.caveats : ''
    },
    theme,
    badges: typeof obj.badges === 'boolean' ? obj.badges : true,
    directoryTree: typeof obj.directoryTree === 'boolean' ? obj.directoryTree : true,
    collapsible: typeof obj.collapsible === 'boolean' ? obj.collapsible : false,
    contributors: typeof obj.contributors === 'boolean' ? obj.contributors : true,
    showcase: typeof obj.showcase === 'boolean' ? obj.showcase : false,
    humanize: typeof obj.humanize === 'boolean' ? obj.humanize : true
  };
}

const VALID_AGENTS = new Set<Exclude<AgentId, 'offline'>>([
  'opencode',
  'antigravity',
  'gemini',
  'aider',
  'goose',
  'claude',
  'codex',
  'gh copilot',
  'ollama'
]);

const VALID_IDES = new Set<HandoffIde>(['antigravity', 'cursor', 'vscode-copilot', 'windsurf']);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && url.pathname === '/') {
      const htmlPath = path.resolve(process.cwd(), 'public/index.html');
      const html = await fs.readFile(htmlPath, 'utf8');
      res.writeHead(200, {
        'content-type': 'text/html; charset=utf-8',
        'content-length': Buffer.byteLength(html)
      });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/scan') {
      const repoParam = url.searchParams.get('repo') ?? '';
      const mode = url.searchParams.get('mode') ?? 'merge';
      const metadata = await scanRepository({
        githubRepo: repoParam || undefined,
        includeGitHub: true,
        remoteOnly: mode === 'remote' && Boolean(repoParam)
      });
      return sendJson(res, 200, { metadata });
    }

    if (req.method === 'GET' && url.pathname === '/api/agents') {
      const agents = await probeAgents();
      return sendJson(res, 200, {
        agents: agents.map((a) => ({
          ...a,
          cliPreview: buildCliCommandPreview(a.id)
        })),
        ides: Array.from(VALID_IDES)
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/generate') {
      const body = await readJsonBody(req);
      const scanned = await scanRepository({ includeGitHub: false });
      const metadata = normalizeMetadata(body.metadata, scanned);
      const answers = normalizeAnswers(body.answers, metadata);
      const report = generateREADMEWithReport({ metadata, answers });
      return sendJson(res, 200, report);
    }

    if (req.method === 'POST' && url.pathname === '/api/humanize') {
      const body = await readJsonBody(req);
      const text = typeof body.markdown === 'string' ? body.markdown : '';
      const result = humanizeMarkdown(text);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && url.pathname === '/api/agent') {
      const body = await readJsonBody(req);
      const agentId = typeof body.agent === 'string' ? body.agent : '';
      if (!VALID_AGENTS.has(agentId as Exclude<AgentId, 'offline'>)) {
        return sendJson(res, 400, { error: 'Unsupported free coding agent.' });
      }
      const typedAgent = agentId as Exclude<AgentId, 'offline'>;
      const scanned = await scanRepository({ includeGitHub: false });
      const metadata = normalizeMetadata(body.metadata, scanned);
      const answers = normalizeAnswers(body.answers, metadata);
      const draftMarkdown = typeof body.markdown === 'string' && body.markdown.trim()
        ? body.markdown
        : generateREADMEWithReport({ metadata, answers }).markdown;
      const prompt = buildAgentPrompt(metadata, answers, draftMarkdown);

      try {
        const refined = await delegateREADME({
          prompt,
          preferredAgent: typedAgent,
          humanize: answers.humanize
        });
        return sendJson(res, 200, {
          executed: true,
          markdown: refined || draftMarkdown,
          prompt,
          cliPreview: buildCliCommandPreview(typedAgent)
        });
      } catch (err) {
        return sendJson(res, 200, {
          executed: false,
          message: err instanceof Error ? err.message : String(err),
          prompt,
          cliPreview: buildCliCommandPreview(typedAgent)
        });
      }
    }

    if (req.method === 'POST' && url.pathname === '/api/handoff') {
      const body = await readJsonBody(req);
      const ideRaw = typeof body.ide === 'string' ? body.ide : 'antigravity';
      const ide: HandoffIde = VALID_IDES.has(ideRaw as HandoffIde) ? (ideRaw as HandoffIde) : 'antigravity';
      const scanned = await scanRepository({ includeGitHub: false });
      const metadata = normalizeMetadata(body.metadata, scanned);
      const answers = normalizeAnswers(body.answers, metadata);
      const draftMarkdown = typeof body.markdown === 'string' && body.markdown.trim()
        ? body.markdown
        : generateREADMEWithReport({ metadata, answers }).markdown;
      const repository = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : metadata.title;
      const handoffDir = path.join(process.cwd(), '.repo-canvas');
      const promptFile = await createHandoffPrompt(handoffDir, {
        repository,
        metadata,
        thoughts: answers.thoughts,
        ide
      });
      const agentPrompt = buildAgentPrompt(metadata, answers, draftMarkdown);
      await prepareHandoff(ide, agentPrompt);
      return sendJson(res, 200, {
        path: path.relative(process.cwd(), promptFile),
        handoffPath: '.repo-canvas/handoff.md',
        prompt: agentPrompt
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/save') {
      const body = await readJsonBody(req);
      const content = typeof body.content === 'string' ? body.content : '';
      if (!content.trim()) {
        return sendJson(res, 400, { error: 'README content is required.' });
      }
      const target = body.target === 'readme' ? 'README.md' : 'README.generated.md';
      const outPath = path.join(process.cwd(), target);
      await fs.writeFile(outPath, content, 'utf8');
      return sendJson(res, 200, { path: path.relative(process.cwd(), outPath) });
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`repo-canvas listening on http://${HOST}:${PORT}`);
});
