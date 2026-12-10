import fs from 'node:fs/promises';
import path from 'node:path';
import type { PromptAnswers, RepoCanvasProfile } from './types.js';

export const PROFILE_FILENAME = '.repo-canvas.json';

export async function loadRepoProfile(cwd = process.cwd()): Promise<RepoCanvasProfile | null> {
  const filePath = path.join(cwd, PROFILE_FILENAME);
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<RepoCanvasProfile>;
    if (!parsed || typeof parsed !== 'object' || !parsed.answers) return null;
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
      repoSlug: typeof parsed.repoSlug === 'string' ? parsed.repoSlug : '',
      answers: parsed.answers
    };
  } catch {
    return null;
  }
}

export async function saveRepoProfile(
  cwd: string,
  repoSlug: string,
  answers: PromptAnswers
): Promise<string> {
  const filePath = path.join(cwd, PROFILE_FILENAME);
  const payload: RepoCanvasProfile = {
    version: 1,
    savedAt: new Date().toISOString(),
    repoSlug,
    answers
  };
  await fs.writeFile(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return filePath;
}
