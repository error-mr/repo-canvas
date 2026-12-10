import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { execa } from 'execa';

export type AgentName = 'claude' | 'codex' | 'gh copilot' | 'api' | 'ollama' | 'offline';

export interface AIDelegateRequest { prompt: string; preferredAgent?: AgentName }

export async function isAgentAvailable(command: string): Promise<boolean> {
  try {
    await execa(command, ['--version'], { reject: false, timeout: 3000 });
    return true;
  } catch { return false; }
}

async function queryOllama(prompt: string): Promise<string> {
  const response = await fetch(`${process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434'}/api/generate`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.OLLAMA_MODEL ?? 'llama3.2', prompt, stream: false })
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const data = await response.json() as { response?: string };
  return data.response ?? '';
}

async function queryOpenAI(prompt: string): Promise<string> {
  const response = await fetch(process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }] })
  });
  if (!response.ok) throw new Error(`API request returned ${response.status}`);
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content ?? '';
}

export async function delegateREADME(request: AIDelegateRequest): Promise<string> {
  const agent = request.preferredAgent;

  if (agent === 'claude' && await isAgentAvailable('claude')) {
    const result = await execa('claude', ['-p', request.prompt], { reject: true });
    return result.stdout;
  }
  if (agent === 'codex' && await isAgentAvailable('codex')) {
    const result = await execa('codex', ['exec', request.prompt], { reject: true });
    return result.stdout;
  }
  if (agent === 'gh copilot') {
    const result = await execa('gh', ['copilot', '-p', request.prompt], { reject: true });
    return result.stdout;
  }
  if (agent === 'ollama' || process.env.OLLAMA_HOST) return queryOllama(request.prompt);
  if (agent === 'api' || process.env.OPENAI_API_KEY) return queryOpenAI(request.prompt);

  throw new Error('No installed AI agent, API key, or Ollama endpoint is available; use offline mode.');
}

export async function prepareHandoff(ide: 'antigravity' | 'cursor' | 'vscode-copilot', prompt: string): Promise<string> {
  const root = process.cwd();
  const handoffDir = path.join(root, '.repo-canvas');
  await fs.mkdir(handoffDir, { recursive: true });
  const promptFile = path.join(handoffDir, 'handoff.md');
  await fs.writeFile(promptFile, prompt, 'utf8');

  const commands: Record<typeof ide, string> = {
    antigravity: 'antigravity', cursor: 'cursor', 'vscode-copilot': 'code'
  };
  const command = commands[ide];
  try { await execa(command, [handoffDir], { reject: true, detached: true }); }
  catch { /* IDE may not be on PATH; still provide the handoff file */ }
  return promptFile;
}
