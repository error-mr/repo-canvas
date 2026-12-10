export type Theme = 'Visual Hero' | 'Minimalist' | 'Comprehensive Docs';

export type AgentId =
  | 'opencode'
  | 'antigravity'
  | 'gemini'
  | 'aider'
  | 'goose'
  | 'claude'
  | 'codex'
  | 'gh copilot'
  | 'ollama'
  | 'offline';

export type HandoffIde = 'antigravity' | 'cursor' | 'vscode-copilot' | 'windsurf';

export interface GitHubContributor {
  login: string;
  contributions: number;
  url: string;
}

export interface AuthorRepo {
  name: string;
  fullName: string;
  url: string;
  description: string;
  language: string;
  stars: number;
}

export interface GitCommitSummary {
  sha: string;
  date: string;
  message: string;
}

export interface GitHubRepoInfo {
  owner: string;
  repo: string;
  fullName: string;
  url: string;
  description: string;
  topics: string[];
  defaultBranch: string;
  stars: number;
  forks: number;
  openIssues: number;
  license: string;
  latestRelease: string;
  contributors: GitHubContributor[];
  languages: string[];
  syncedAt: string;
  source: 'gh-cli' | 'github-api' | 'offline';
}

export interface EntryPointSummary {
  file: string;
  summary: string;
}

export interface ArchitectureNode {
  id: string;
  label: string;
  file: string;
  role: string;
  exports: string[];
  imports: string[];
  group: 'entry' | 'core' | 'infra' | 'ui';
}

export interface ArchitectureEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DetectedAssets {
  logos: string[];
  banners: string[];
}

export interface ProjectMetadata {
  title: string;
  description: string;
  tagline: string;
  owner: string;
  repo: string;
  remoteUrl: string;
  language: string;
  packageManager: string;
  dependencies: string[];
  scripts: Record<string, string>;
  license: string;
  installCommand: string;
  runCommand: string;
  powershellInstall?: string;
  envExample: string[];
  dockerfiles: string[];
  ciWorkflows: string[];
  entryPoints: EntryPointSummary[];
  modules?: ArchitectureNode[];
  edges?: ArchitectureEdge[];
  assets?: DetectedAssets;
  gitHistory?: GitCommitSummary[];
  authorRepos?: AuthorRepo[];
  folderTree: string;
  github?: GitHubRepoInfo;
  study?: RepoStudy;
}

export type RepositoryMetadata = ProjectMetadata;

export type WritingVoice =
  | 'Direct builder voice'
  | 'Curious craftsman'
  | 'Product demo punchy'
  | 'Strict technical reference';

export type ReadmeStylePreset =
  | 'Dark-mode Interactive Showcase'
  | 'Visual Hero'
  | 'Engineering Deep Dive'
  | 'Minimalist Hacker Card'
  | 'Comprehensive Docs';

export interface CodePatternFinding {
  category: 'custom-engine' | 'security' | 'ui-flow' | 'cli-ergonomics' | 'testing-style';
  title: string;
  file: string;
  evidence: string;
  whyUnique: string;
  zeroDependency?: boolean;
}

export interface StylePitch {
  id: ReadmeStylePreset;
  label: string;
  reason: string;
  previewSummary: string;
  recommendedTheme: Theme;
  score: number;
}

export interface RepoStudy {
  topic: string;
  topicSummary: string;
  creativityScore: number;
  creativityTraits: string[];
  zeroDepModules: Array<{ file: string; reason: string; lines: number }>;
  unconventionalChoices: string[];
  patterns: CodePatternFinding[];
  recommendedStyle: ReadmeStylePreset;
  recommendedVoice: WritingVoice;
  stylePitches: StylePitch[];
  testSummary: string;
}

export interface AdaptiveQuestion {
  id: string;
  tier: 'core' | 'deep';
  category: 'style' | 'voice' | 'uniqueness' | 'under-the-hood' | 'comparison' | 'workflow';
  question: string;
  codeClue: string;
  clueFile?: string;
  kind: 'choice' | 'multi' | 'text';
  options?: Array<{ value: string; label: string; hint?: string }>;
  defaultValue: string | string[];
}

export interface CreatorThoughts {
  motivation: string;
  keyDecision: string;
  caveats: string;
}

export interface UniquenessAnswers {
  stylePreset?: ReadmeStylePreset;
  voice?: WritingVoice;
  topHighlight?: string;
  spotlightModules?: string[];
  includeComparisonTable?: boolean;
  includeDesignDecisions?: boolean;
  includeUnderTheHood?: boolean;
  includeRealDiffs?: boolean;
  customDifferentiators?: string[];
  audienceNote?: string;
}

export interface PromptAnswers {
  title: string;
  tagline: string;
  description: string;
  thoughts?: CreatorThoughts;
  uniqueness?: UniquenessAnswers;
  adaptiveResponses?: Record<string, string | string[]>;
  theme: Theme;
  badges: boolean;
  directoryTree: boolean;
  collapsible: boolean;
  contributors: boolean;
  showcase: boolean;
  humanize?: boolean;
  architectureDiagram?: boolean;
  powershell?: boolean;
  authorRepos?: boolean;
  logoPath?: string;
  bannerPath?: string;
  autoLogo?: boolean;
  demoSvg?: boolean;
}

export interface RepoCanvasProfile {
  version: 1;
  savedAt: string;
  repoSlug: string;
  answers: PromptAnswers;
}

export interface HumanizeChange {
  pattern: string;
  original: string;
  replacement: string;
  reason: string;
}

export interface HumanizeResult {
  markdown: string;
  changes: HumanizeChange[];
}

export interface CompletenessCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn';
  detail: string;
}

export interface CompanionDocs {
  contributing: string;
  changelog: string;
  workflow: string;
  demoSvg: string;
  logoSvg: string;
}

export interface AgentInfo {
  id: Exclude<AgentId, 'offline'>;
  name: string;
  command: string;
  freeTier: string;
  installHint: string;
  available: boolean;
}
