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
  license: string;
  installCommand: string;
  runCommand: string;
  envExample: string[];
  folderTree: string;
}
