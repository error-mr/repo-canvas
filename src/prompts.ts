import * as clack from '@clack/prompts';
import { buildAdaptiveStudyQuestions } from './study.js';
import type {
  AdaptiveQuestion,
  AgentId,
  AgentInfo,
  ProjectMetadata,
  PromptAnswers,
  ReadmeStylePreset,
  RepoCanvasProfile,
  Theme,
  UniquenessAnswers,
  WritingVoice
} from './types.js';

export type { PromptAnswers, Theme } from './types.js';

export interface WizardResult {
  answers: PromptAnswers;
  selectedAgent?: AgentId;
}

async function askAdaptiveQuestion(
  q: AdaptiveQuestion,
  existingValue?: string | string[]
): Promise<string | string[] | null> {
  if (q.codeClue) {
    clack.log.info(`Code clue${q.clueFile ? ` (${q.clueFile})` : ''}: ${q.codeClue}`);
  }

  if (q.kind === 'choice' && q.options?.length) {
    const initial = typeof existingValue === 'string' && q.options.some((o) => o.value === existingValue)
      ? existingValue
      : String(q.defaultValue);
    const res = await clack.select({
      message: q.question,
      initialValue: initial,
      options: q.options.map((o) => ({ value: o.value, label: o.label, hint: o.hint }))
    });
    if (clack.isCancel(res)) return null;
    return String(res);
  }

  if (q.kind === 'multi' && q.options?.length) {
    const validSet = new Set(q.options.map((o) => o.value));
    const initial = Array.isArray(existingValue)
      ? existingValue.filter((v) => validSet.has(v))
      : (Array.isArray(q.defaultValue) ? q.defaultValue.filter((v) => validSet.has(v)) : []);
    const res = await clack.multiselect({
      message: q.question,
      required: false,
      initialValues: initial,
      options: q.options.map((o) => ({ value: o.value, label: o.label, hint: o.hint }))
    });
    if (clack.isCancel(res)) return null;
    return res as string[];
  }

  const initialText = typeof existingValue === 'string'
    ? existingValue
    : (typeof q.defaultValue === 'string' ? q.defaultValue : '');
  const res = await clack.text({
    message: q.question,
    placeholder: initialText || 'Optional — press Enter to skip',
    initialValue: initialText
  });
  if (clack.isCancel(res)) return null;
  return String(res ?? '');
}

export async function collectAnswers(
  detected: Pick<ProjectMetadata, 'title' | 'tagline' | 'description'> & Partial<ProjectMetadata>,
  agents: AgentInfo[] = []
): Promise<PromptAnswers | null> {
  const result = await collectWizardAnswers(detected, agents, { askAgentChoice: false });
  return result ? result.answers : null;
}

export async function collectWizardAnswers(
  detected: Pick<ProjectMetadata, 'title' | 'tagline' | 'description'> & Partial<ProjectMetadata>,
  agents: AgentInfo[] = [],
  options: { askAgentChoice?: boolean; deep?: boolean; savedProfile?: RepoCanvasProfile | null } = {}
): Promise<WizardResult | null> {
  const saved = options.savedProfile?.answers;

  if (detected.study) {
    const s = detected.study;
    const topPitch = s.stylePitches[0];
    clack.note([
      `Topic: ${s.topic}`,
      `Creativity score: ${s.creativityScore}/100 · ${s.creativityTraits.join(' · ')}`,
      s.zeroDepModules.length
        ? `Custom 0-dep modules: ${s.zeroDepModules.map((m) => m.file).join(', ')}`
        : `Tests: ${s.testSummary}`,
      `Top style pitch: ${topPitch?.label ?? s.recommendedStyle} — ${topPitch?.reason ?? ''}`,
      `Recommended voice: ${s.recommendedVoice}`
    ].join('\n'), 'Repo Study Card');
  }

  const fullMeta = {
    dependencies: [],
    scripts: {},
    envExample: [],
    dockerfiles: [],
    ciWorkflows: [],
    entryPoints: [],
    owner: '',
    repo: '',
    remoteUrl: '',
    language: 'TypeScript',
    packageManager: 'npm',
    license: 'Not specified',
    installCommand: 'npm install',
    runCommand: 'npm start',
    folderTree: '',
    ...detected
  } as ProjectMetadata;

  const allQuestions = buildAdaptiveStudyQuestions(fullMeta, detected.study);
  const coreQuestions = allQuestions.filter((q) => q.tier === 'core');
  const deepQuestions = allQuestions.filter((q) => q.tier === 'deep');
  const adaptiveResponses: Record<string, string | string[]> = { ...(saved?.adaptiveResponses ?? {}) };

  clack.log.step('5 Core Code-Study Questions');
  for (const q of coreQuestions) {
    const answer = await askAdaptiveQuestion(q, adaptiveResponses[q.id]);
    if (answer === null) return null;
    adaptiveResponses[q.id] = answer;
  }

  let runDeep = Boolean(options.deep);
  if (!runDeep) {
    const wantDeep = await clack.confirm({
      message: `Run optional deep-dive (${deepQuestions.length} extra questions on design trade-offs, custom code & caveats)?`,
      initialValue: false
    });
    if (clack.isCancel(wantDeep)) return null;
    runDeep = Boolean(wantDeep);
  }

  if (runDeep) {
    clack.log.step('Optional Deep-Dive Interview');
    for (const q of deepQuestions) {
      const answer = await askAdaptiveQuestion(q, adaptiveResponses[q.id]);
      if (answer === null) return null;
      adaptiveResponses[q.id] = answer;
    }
  }

  const title = await clack.text({
    message: 'Project title',
    placeholder: saved?.title || detected.title,
    initialValue: saved?.title || detected.title
  });
  if (clack.isCancel(title)) return null;

  const tagline = await clack.text({
    message: 'One-line tagline',
    placeholder: saved?.tagline || detected.tagline,
    initialValue: saved?.tagline || detected.tagline
  });
  if (clack.isCancel(tagline)) return null;

  const description = await clack.text({
    message: 'Project description',
    placeholder: saved?.description || detected.description || 'Describe what this project does in plain language.',
    initialValue: saved?.description || detected.description
  });
  if (clack.isCancel(description)) return null;

  const motivation = runDeep
    ? String(adaptiveResponses.motivation ?? saved?.thoughts?.motivation ?? '')
    : (saved?.thoughts?.motivation ?? '');
  const keyDecision = runDeep
    ? String(adaptiveResponses.keyDecision ?? saved?.thoughts?.keyDecision ?? '')
    : (saved?.thoughts?.keyDecision ?? detected.study?.unconventionalChoices[0] ?? '');
  const caveats = runDeep
    ? String(adaptiveResponses.caveats ?? saved?.thoughts?.caveats ?? '')
    : (saved?.thoughts?.caveats ?? '');

  const detectedLogos = detected.assets?.logos ?? [];
  let logoPath = '';
  let autoLogo = false;
  if (detectedLogos.length > 0) {
    const logoChoice = await clack.select({
      message: 'Choose a project logo',
      initialValue: detectedLogos[0],
      options: [
        ...detectedLogos.map((file) => ({ value: file, label: file })),
        { value: '__auto__', label: 'Auto-generate SVG logo (assets/logo.svg)' },
        { value: '__none__', label: 'No logo' }
      ]
    });
    if (clack.isCancel(logoChoice)) return null;
    if (logoChoice === '__auto__') autoLogo = true;
    else if (logoChoice !== '__none__') logoPath = String(logoChoice);
  } else {
    const genLogo = await clack.confirm({
      message: 'No logo found in repo — auto-generate an SVG logo (assets/logo.svg)?',
      initialValue: true
    });
    if (clack.isCancel(genLogo)) return null;
    autoLogo = Boolean(genLogo);
  }

  const chosenStyle = String(adaptiveResponses.stylePreset ?? 'Visual Hero') as ReadmeStylePreset;
  const matchedPitch = detected.study?.stylePitches.find((p) => p.id === chosenStyle);
  const defaultTheme: Theme = matchedPitch?.recommendedTheme ?? saved?.theme ?? 'Visual Hero';

  const widgets = await clack.multiselect({
    message: 'Choose README widgets & uniqueness blocks',
    required: false,
    initialValues: ['Comparison', 'Design decisions', 'Under the Hood', 'Badges', 'Architecture', 'PowerShell', 'Directory tree', 'Demo SVG'],
    options: [
      { value: 'Comparison', label: 'What Makes This Different comparison table' },
      { value: 'Design decisions', label: 'Design Decisions & Trade-offs section' },
      { value: 'Under the Hood', label: 'Under the Hood clickable module spotlight' },
      { value: 'Badges', label: 'Dynamic Shields.io badges' },
      { value: 'Architecture', label: 'Clickable Mermaid architecture diagram' },
      { value: 'PowerShell', label: 'Windows PowerShell install command' },
      { value: 'Directory tree', label: 'ASCII directory tree' },
      { value: 'Collapsible', label: 'Collapsible environment/troubleshooting sections' },
      { value: 'Contributors', label: 'GitHub contributor grid' },
      { value: 'Author repos', label: 'More projects by the same GitHub author' },
      { value: 'Demo SVG', label: 'Auto-generated animated SVG terminal demo' }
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

  const uniqueness: UniquenessAnswers = {
    stylePreset: chosenStyle,
    voice: String(adaptiveResponses.voice ?? 'Direct builder voice') as WritingVoice,
    topHighlight: String(adaptiveResponses.topHighlight ?? ''),
    spotlightModules: Array.isArray(adaptiveResponses.spotlightModules)
      ? adaptiveResponses.spotlightModules
      : [],
    customDifferentiators: Array.isArray(adaptiveResponses.customDifferentiators)
      ? adaptiveResponses.customDifferentiators
      : [],
    includeComparisonTable: selected.has('Comparison'),
    includeDesignDecisions: selected.has('Design decisions'),
    includeUnderTheHood: selected.has('Under the Hood'),
    includeRealDiffs: adaptiveResponses.includeRealDiffs !== 'no',
    audienceNote: typeof adaptiveResponses.audienceNote === 'string' ? adaptiveResponses.audienceNote : undefined
  };

  return {
    answers: {
      title: String(title),
      tagline: String(tagline),
      description: String(description),
      thoughts: {
        motivation,
        keyDecision,
        caveats
      },
      uniqueness,
      adaptiveResponses,
      theme: defaultTheme,
      badges: selected.has('Badges'),
      architectureDiagram: selected.has('Architecture'),
      powershell: selected.has('PowerShell'),
      directoryTree: selected.has('Directory tree'),
      collapsible: selected.has('Collapsible'),
      contributors: selected.has('Contributors'),
      authorRepos: selected.has('Author repos'),
      showcase: selected.has('Demo SVG'),
      demoSvg: selected.has('Demo SVG'),
      logoPath: logoPath || undefined,
      autoLogo,
      humanize: Boolean(humanize)
    },
    selectedAgent
  };
}
