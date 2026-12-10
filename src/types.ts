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
  envExample: string[];
  dockerfiles: string[];
  ciWorkflows: string[];
  entryPoints: EntryPointSummary[];
  folderTree: string;
  github?: GitHubRepoInfo;
}

export type RepositoryMetadata = ProjectMetadata;

export interface CreatorThoughts {
  motivation: string;
  keyDecision: string;
  caveats: string;
}

export interface PromptAnswers {
  title: string;
  tagline: string;
  description: string;
  thoughts?: CreatorThoughts;
  theme: Theme;
  badges: boolean;
  directoryTree: boolean;
  collapsible: boolean;
  contributors: boolean;
  showcase: boolean;
  humanize?: boolean;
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

export interface AgentInfo {
  id: Exclude<AgentId, 'offline'>;
  name: string;
  command: string;
  freeTier: string;
  installHint: string;
  available: boolean;
}
