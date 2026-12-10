export type AgentName = 'claude' | 'codex' | 'gh copilot' | 'api' | 'ollama' | 'offline';

export interface AIDelegateRequest {
  prompt: string;
  preferredAgent?: AgentName;
}

export function isAgentAvailable(command: string): boolean {
  return false;
}

export async function delegateREADME(request: AIDelegateRequest): Promise<string> {
  throw new Error(`AI delegation not implemented: ${request.preferredAgent ?? 'offline'} fallback required`);
}
