import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { execa } from 'execa';
import { HUMANIZER_AGENT_RULES, humanizeMarkdown } from './humanizer.js';
import type { AgentId, AgentInfo, HandoffIde, PromptAnswers, RepositoryMetadata } from './types.js';

export type AgentName = AgentId;

export interface AIDelegateRequest {
  prompt: string;
  preferredAgent?: AgentName;
  humanize?: boolean;
}

export const FREE_AGENT_CATALOG: Array<Omit<AgentInfo, 'available'>> = [
  {
    id: 'opencode',
    name: 'OpenCode CLI (Free Plan)',
    command: 'opencode',
    freeTier: 'Free open-source CLI with built-in free cloud & local models',
    installHint: 'npm i -g @opencode/cli@latest'
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    command: 'antigravity',
    freeTier: 'Free agentic IDE & CLI handoff workflow',
    installHint: 'Install Antigravity IDE and enable shell CLI'
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    command: 'gemini',
    freeTier: 'Free tier with personal Google account login',
    installHint: 'npm i -g @google/gemini-cli'
  },
  {
    id: 'aider',
    name: 'Aider',
    command: 'aider',
    freeTier: 'Open-source terminal coding agent',
    installHint: 'pip install aider-chat'
  },
  {
    id: 'goose',
    name: 'Goose',
    command: 'goose',
    freeTier: 'Open-source extensible local coding agent',
    installHint: 'brew install block-goose-cli'
  },
  {
    id: 'claude',
    name: 'Claude Code CLI',
    command: 'claude',
    freeTier: 'Uses existing local Claude CLI session',
    installHint: 'npm i -g @anthropic-ai/claude-code'
  },
  {
    id: 'codex',
    name: 'OpenAI Codex CLI',
    command: 'codex',
    freeTier: 'Uses existing local Codex CLI session',
    installHint: 'npm i -g @openai/codex'
  },
  {
    id: 'gh copilot',
    name: 'GitHub Copilot CLI',
    command: 'gh',
    freeTier: 'Uses local GitHub CLI Copilot extension',
    installHint: 'gh extension install github/gh-copilot'
  },
  {
    id: 'ollama',
    name: 'Local Ollama',
    command: 'ollama',
    freeTier: '100% free & offline local models',
    installHint: 'ollama pull llama3.2'
  }
];

export async function isAgentAvailable(command: string): Promise<boolean> {
  if (command === 'ollama') {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434'}/api/tags`, {
        signal: controller.signal
      });
      clearTimeout(timer);
      if (res.ok) return true;
    } catch { /* fall through to binary check */ }
  }

  try {
    const args = command === 'gh' ? ['copilot', '--help'] : ['--version'];
    const result = await execa(command, args, { reject: false, timeout: 2500 });
    return result.exitCode === 0;
  } catch {
    return false;
  }
}

export async function probeAgents(): Promise<AgentInfo[]> {
  return Promise.all(
    FREE_AGENT_CATALOG.map(async (agent) => ({
      ...agent,
      available: await isAgentAvailable(agent.command)
    }))
  );
}

async function queryOllama(prompt: string): Promise<string> {
  const response = await fetch(`${process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434'}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.OLLAMA_MODEL ?? 'llama3.2', prompt, stream: false })
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const data = await response.json() as { response?: string };
  return data.response ?? '';
}

export function buildAgentPrompt(
  metadata: RepositoryMetadata,
  answers: PromptAnswers,
  draftMarkdown: string
): string {
  const thoughtsBlock = answers.thoughts
    ? [
        answers.thoughts.motivation ? `- Motivation: ${answers.thoughts.motivation}` : '',
        answers.thoughts.keyDecision ? `- Key design choice: ${answers.thoughts.keyDecision}` : '',
        answers.thoughts.caveats ? `- Caveats / notes: ${answers.thoughts.caveats}` : ''
      ].filter(Boolean).join('\n')
    : '';

  const study = metadata.study;
  const studyBlock = study
    ? [
        `Code-pattern & creativity dossier:`,
        `- Detected topic: ${study.topic} (${study.topicSummary})`,
        `- Creativity traits: ${study.creativityTraits.join('; ')}`,
        study.zeroDepModules.length
          ? `- Custom zero-dep modules: ${study.zeroDepModules.map((m) => `${m.file} (${m.reason})`).join('; ')}`
          : '',
        study.unconventionalChoices.length
          ? `- Deliberate technical choices: ${study.unconventionalChoices.join('; ')}`
          : '',
        study.patterns.length
          ? `- Code patterns studied: ${study.patterns.map((p) => `${p.title} [${p.file}]: ${p.whyUnique}`).join('; ')}`
          : '',
        `- Recommended style & voice: ${answers.uniqueness?.stylePreset ?? study.recommendedStyle} / ${answers.uniqueness?.voice ?? study.recommendedVoice}`
      ].filter(Boolean).join('\n')
    : '';

  const uniquenessBlock = answers.uniqueness
    ? [
        'Creator interview choices:',
        answers.uniqueness.topHighlight ? `- Lead highlight: ${answers.uniqueness.topHighlight}` : '',
        answers.uniqueness.spotlightModules?.length
          ? `- Spotlight modules: ${answers.uniqueness.spotlightModules.join(', ')}`
          : '',
        answers.uniqueness.customDifferentiators?.length
          ? `- Differentiators: ${answers.uniqueness.customDifferentiators.join('; ')}`
          : '',
        answers.uniqueness.audienceNote ? `- Target audience: ${answers.uniqueness.audienceNote}` : ''
      ].filter(Boolean).join('\n')
    : '';

  return [
    'Refine the following README.md draft so it reads like a human developer wrote it for fellow engineers.',
    'Preserve the Markdown structure, badges, commands, comparison tables, Under the Hood links, and GitHub URLs, and return Markdown only with no extra commentary.',
    '',
    HUMANIZER_AGENT_RULES,
    '',
    thoughtsBlock ? `Creator's own notes (keep this authentic voice):\n${thoughtsBlock}\n` : '',
    studyBlock ? `${studyBlock}\n` : '',
    uniquenessBlock ? `${uniquenessBlock}\n` : '',
    `Repository context:\n- Name: ${metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : metadata.title}\n- Language: ${metadata.language} (${metadata.packageManager})\n- Entry points: ${metadata.entryPoints.map((e) => `${e.file} (${e.summary})`).join('; ') || 'none detected'}\n- CI/Docker: ${[...metadata.ciWorkflows, ...metadata.dockerfiles].join(', ') || 'none detected'}`,
    '',
    'Draft README:',
    draftMarkdown
  ].filter(Boolean).join('\n');
}

export function buildCliCommandPreview(agent: Exclude<AgentId, 'offline'>): string {
  switch (agent) {
    case 'opencode':
      return 'opencode run "<prompt from .repo-canvas/handoff.md>"';
    case 'antigravity':
      return 'antigravity .repo-canvas';
    case 'gemini':
      return 'gemini -p "<prompt from .repo-canvas/handoff.md>"';
    case 'aider':
      return 'aider README.md --message "<prompt from .repo-canvas/handoff.md>"';
    case 'goose':
      return 'goose run --text "<prompt from .repo-canvas/handoff.md>"';
    case 'claude':
      return 'claude -p "<prompt from .repo-canvas/handoff.md>"';
    case 'codex':
      return 'codex exec "<prompt from .repo-canvas/handoff.md>"';
    case 'gh copilot':
      return 'gh copilot -p "<prompt from .repo-canvas/handoff.md>"';
    case 'ollama':
      return 'ollama run llama3.2 < .repo-canvas/handoff.md';
  }
}

export async function delegateREADME(request: AIDelegateRequest): Promise<string> {
  const agent = request.preferredAgent;
  let output = '';

  if (agent === 'opencode' && await isAgentAvailable('opencode')) {
    const result = await execa('opencode', ['run', request.prompt], { reject: true });
    output = result.stdout;
  } else if (agent === 'gemini' && await isAgentAvailable('gemini')) {
    const result = await execa('gemini', ['-p', request.prompt], { reject: true });
    output = result.stdout;
  } else if (agent === 'aider' && await isAgentAvailable('aider')) {
    const result = await execa('aider', ['--message', request.prompt, '--yes-always'], { reject: true });
    output = result.stdout;
  } else if (agent === 'goose' && await isAgentAvailable('goose')) {
    const result = await execa('goose', ['run', '--text', request.prompt], { reject: true });
    output = result.stdout;
  } else if (agent === 'claude' && await isAgentAvailable('claude')) {
    const result = await execa('claude', ['-p', request.prompt], { reject: true });
    output = result.stdout;
  } else if (agent === 'codex' && await isAgentAvailable('codex')) {
    const result = await execa('codex', ['exec', request.prompt], { reject: true });
    output = result.stdout;
  } else if (agent === 'gh copilot' && await isAgentAvailable('gh')) {
    const result = await execa('gh', ['copilot', '-p', request.prompt], { reject: true });
    output = result.stdout;
  } else if (agent === 'ollama' || (!agent && await isAgentAvailable('ollama'))) {
    output = await queryOllama(request.prompt);
  } else if (agent === 'antigravity') {
    await prepareHandoff('antigravity', request.prompt);
    throw new Error('Antigravity handoff prompt prepared in .repo-canvas/handoff.md (open in Antigravity to apply).');
  } else {
    throw new Error(
      `No local ${agent ?? 'coding'} agent detected on PATH. Use offline mode, IDE handoff, or install a free agent such as OpenCode or Ollama.`
    );
  }

  const trimmed = output.trim();
  if (!trimmed) return '';
  return request.humanize === false ? trimmed : humanizeMarkdown(trimmed).markdown;
}

export async function prepareHandoff(ide: HandoffIde, prompt: string): Promise<string> {
  const root = process.cwd();
  const handoffDir = path.join(root, '.repo-canvas');
  await fs.mkdir(handoffDir, { recursive: true });
  const promptFile = path.join(handoffDir, 'handoff.md');
  await fs.writeFile(promptFile, `${prompt}\n\n---\n\n${HUMANIZER_AGENT_RULES}\n`, 'utf8');

  const commands: Record<HandoffIde, string> = {
    antigravity: 'antigravity',
    cursor: 'cursor',
    'vscode-copilot': 'code',
    windsurf: 'windsurf'
  };
  const command = commands[ide];
  try {
    await execa(command, [handoffDir], { reject: true, detached: true });
  } catch {
    /* IDE may not be on PATH; still provide the handoff file */
  }
  return promptFile;
}
