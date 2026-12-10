import fs from 'node:fs/promises';
import path from 'node:path';

export interface HandoffPromptOptions {
  repository: string;
  metadata: unknown;
}

export async function createHandoffPrompt(outputDir: string, options: HandoffPromptOptions): Promise<string> {
  await fs.mkdir(outputDir, { recursive: true });
  const file = path.join(outputDir, 'README.prompt.md');
  await fs.writeFile(file, `# README generation task\n\nRepository: ${options.repository}\n\nGenerate and write an attractive README.md based on this metadata:\n\n\`\`\`json\n${JSON.stringify(options.metadata, null, 2)}\n\`\`\`\n`, 'utf8');
  return file;
}
