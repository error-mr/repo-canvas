import fs from 'node:fs/promises';

export async function writeGeneratedReadme(outputPath: string, content: string): Promise<void> {
  await fs.writeFile(outputPath, content, 'utf8');
}
