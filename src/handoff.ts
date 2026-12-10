import fs from 'node:fs/promises';
import path from 'node:path';
import { HUMANIZER_AGENT_RULES } from './humanizer.js';
import type { CreatorThoughts } from './types.js';

export interface HandoffPromptOptions {
  repository: string;
  metadata: unknown;
  thoughts?: CreatorThoughts;
  ide?: string;
}

export async function createHandoffPrompt(outputDir: string, options: HandoffPromptOptions): Promise<string> {
  await fs.mkdir(outputDir, { recursive: true });
  const file = path.join(outputDir, 'README.prompt.md');

  const thoughtsSection = options.thoughts && (
    options.thoughts.motivation.trim() ||
    options.thoughts.keyDecision.trim() ||
    options.thoughts.caveats.trim()
  )
    ? [
        '## Creator Thoughts (preserve authentic author voice)',
        options.thoughts.motivation.trim() ? `- **Why this exists:** ${options.thoughts.motivation.trim()}` : '',
        options.thoughts.keyDecision.trim() ? `- **Key design choice:** ${options.thoughts.keyDecision.trim()}` : '',
        options.thoughts.caveats.trim() ? `- **Rough edges / caveats:** ${options.thoughts.caveats.trim()}` : '',
        ''
      ].filter(Boolean).join('\n')
    : '';

  const content = [
    `# README generation task${options.ide ? ` (${options.ide})` : ''}`,
    '',
    `Repository: ${options.repository}`,
    '',
    thoughtsSection,
    '## Writing Style Rules (blader/humanizer)',
    HUMANIZER_AGENT_RULES,
    '',
    '## Detected Repository Metadata',
    '```json',
    JSON.stringify(options.metadata, null, 2),
    '```',
    ''
  ].filter(Boolean).join('\n');

  await fs.writeFile(file, content, 'utf8');
  return file;
}
