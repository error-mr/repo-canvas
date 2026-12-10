export type Theme = 'Visual Hero' | 'Minimalist' | 'Comprehensive Docs';

export interface PromptAnswers {
  title: string;
  tagline: string;
  description: string;
  theme: Theme;
  badges: boolean;
  directoryTree: boolean;
  collapsible: boolean;
  contributors: boolean;
  showcase: boolean;
}

export async function collectAnswers(_detected: unknown): Promise<PromptAnswers | null> {
  return null;
}
