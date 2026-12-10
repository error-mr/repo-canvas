import * as clack from '@clack/prompts';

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

interface DetectedMetadata {
  title: string;
  tagline: string;
  description: string;
}

export async function collectAnswers(detected: DetectedMetadata): Promise<PromptAnswers | null> {
  const title = await clack.text({ message: 'Project title', placeholder: detected.title, initialValue: detected.title });
  if (clack.isCancel(title)) return null;

  const tagline = await clack.text({ message: 'One-line tagline', placeholder: detected.tagline, initialValue: detected.tagline });
  if (clack.isCancel(tagline)) return null;

  const description = await clack.text({
    message: 'Project description',
    placeholder: detected.description || 'Describe what this project does.',
    initialValue: detected.description
  });
  if (clack.isCancel(description)) return null;

  const theme = await clack.select({
    message: 'Choose a README layout',
    initialValue: 'Visual Hero',
    options: [
      { value: 'Visual Hero', label: 'Visual Hero', hint: 'Centered header, badges, and showcase' },
      { value: 'Minimalist', label: 'Minimalist', hint: 'Short and practical' },
      { value: 'Comprehensive Docs', label: 'Comprehensive Docs', hint: 'Table of contents and sections' }
    ]
  });
  if (clack.isCancel(theme)) return null;

  const widgets = await clack.multiselect({
    message: 'Choose README widgets',
    required: false,
    initialValues: ['Badges', 'Directory tree'],
    options: [
      { value: 'Badges', label: 'Dynamic Shields.io badges' },
      { value: 'Directory tree', label: 'ASCII directory tree' },
      { value: 'Collapsible', label: 'Collapsible environment/troubleshooting sections' },
      { value: 'Contributors', label: 'GitHub contributor grid' },
      { value: 'Showcase', label: 'Demo GIF/screenshot showcase' }
    ]
  });
  if (clack.isCancel(widgets)) return null;
  const selected = new Set(widgets as string[]);

  return {
    title: String(title), tagline: String(tagline), description: String(description),
    theme: theme as Theme,
    badges: selected.has('Badges'), directoryTree: selected.has('Directory tree'),
    collapsible: selected.has('Collapsible'), contributors: selected.has('Contributors'),
    showcase: selected.has('Showcase')
  };
}
