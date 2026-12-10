import * as clack from '@clack/prompts';
import type { AgentId, AgentInfo, PromptAnswers, Theme } from './types.js';

export type { PromptAnswers, Theme } from './types.js';

interface DetectedMetadata {
  title: string;
  tagline: string;
  description: string;
}

export interface WizardResult {
  answers: PromptAnswers;
  selectedAgent?: AgentId;
}

export async function collectAnswers(
  detected: DetectedMetadata,
  agents: AgentInfo[] = []
): Promise<PromptAnswers | null> {
  const result = await collectWizardAnswers(detected, agents, { askAgentChoice: false });
  return result ? result.answers : null;
}

export async function collectWizardAnswers(
  detected: DetectedMetadata,
  agents: AgentInfo[] = [],
  options: { askAgentChoice?: boolean } = {}
): Promise<WizardResult | null> {
  const title = await clack.text({
    message: 'Project title',
    placeholder: detected.title,
    initialValue: detected.title
  });
  if (clack.isCancel(title)) return null;

  const tagline = await clack.text({
    message: 'One-line tagline',
    placeholder: detected.tagline,
    initialValue: detected.tagline
  });
  if (clack.isCancel(tagline)) return null;

  const description = await clack.text({
    message: 'Project description',
    placeholder: detected.description || 'Describe what this project does in plain language.',
    initialValue: detected.description
  });
  if (clack.isCancel(description)) return null;

  const motivation = await clack.text({
    message: "Creator's thoughts — why did you build this? (optional)",
    placeholder: 'e.g. I got tired of bloated README generators asking for API keys...',
    initialValue: ''
  });
  if (clack.isCancel(motivation)) return null;

  const keyDecision = await clack.text({
    message: 'Key design choice or opinion you want readers to know (optional)',
    placeholder: 'e.g. Scans local files and GitHub simultaneously with zero setup.',
    initialValue: ''
  });
  if (clack.isCancel(keyDecision)) return null;

  const caveats = await clack.text({
    message: 'Any rough edges, limits, or notes for contributors? (optional)',
    placeholder: 'e.g. Tested on Node 20+; Windows path edge cases welcome.',
    initialValue: ''
  });
  if (clack.isCancel(caveats)) return null;

  const theme = await clack.select({
    message: 'Choose a README layout',
    initialValue: 'Visual Hero',
    options: [
      { value: 'Visual Hero', label: 'Visual Hero', hint: 'Centered header, badges, and showcase' },
      { value: 'Minimalist', label: 'Minimalist', hint: 'Short and practical' },
      { value: 'Comprehensive Docs', label: 'Comprehensive Docs', hint: 'Table of contents and build details' }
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

  const humanize = await clack.confirm({
    message: 'Apply blader/humanizer pass to strip AI-sounding phrasing?',
    initialValue: true
  });
  if (clack.isCancel(humanize)) return null;

  let selectedAgent: AgentId | undefined;
  if (options.askAgentChoice) {
    const agentOptions = [
      { value: 'offline', label: 'Offline human-tuned generator', hint: 'Instant, no external agent needed' },
      ...agents.map((a) => ({
        value: a.id,
        label: `${a.name}${a.available ? ' (detected)' : ''}`,
        hint: a.available ? a.freeTier : `${a.freeTier} · install: ${a.installHint}`
      }))
    ];
    const picked = await clack.select({
      message: 'Sync with a free coding agent? (no API key needed)',
      initialValue: 'offline',
      options: agentOptions
    });
    if (clack.isCancel(picked)) return null;
    selectedAgent = picked as AgentId;
  }

  return {
    answers: {
      title: String(title),
      tagline: String(tagline),
      description: String(description),
      thoughts: {
        motivation: String(motivation ?? ''),
        keyDecision: String(keyDecision ?? ''),
        caveats: String(caveats ?? '')
      },
      theme: theme as Theme,
      badges: selected.has('Badges'),
      directoryTree: selected.has('Directory tree'),
      collapsible: selected.has('Collapsible'),
      contributors: selected.has('Contributors'),
      showcase: selected.has('Showcase'),
      humanize: Boolean(humanize)
    },
    selectedAgent
  };
}
