import { buildClickableMermaid } from './docs.js';
import { buildGitHubSyncCommands } from './github.js';
import { humanizeMarkdown } from './humanizer.js';
import type { HumanizeChange, PromptAnswers, RepositoryMetadata } from './types.js';

export interface GeneratedReadmeOptions {
  metadata: RepositoryMetadata;
  answers: PromptAnswers;
}

export interface GeneratedReadmeReport {
  markdown: string;
  humanizeChanges: HumanizeChange[];
  githubCommands: string[];
}

export function generateREADMEWithReport({ metadata, answers }: GeneratedReadmeOptions): GeneratedReadmeReport {
  const repo = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : '';
  const repoUrl = repo ? `https://github.com/${repo}` : '';
  const badges = answers.badges && repo
    ? [
        `[![Stars](https://img.shields.io/github/stars/${repo})](${repoUrl}/stargazers)`,
        `[![Forks](https://img.shields.io/github/forks/${repo})](${repoUrl}/forks)`,
        `[![Issues](https://img.shields.io/github/issues/${repo})](${repoUrl}/issues)`,
        `[![License](https://img.shields.io/github/license/${repo})](LICENSE)`,
        `[![Top Language](https://img.shields.io/github/languages/top/${repo})](${repoUrl})`
      ].join(' ')
    : '';

  const effectiveLogo = answers.logoPath?.trim()
    ? answers.logoPath.trim()
    : (answers.autoLogo ? './assets/logo.svg' : '');
  const logoMarkdown = effectiveLogo
    ? `<img src="${effectiveLogo}" alt="${answers.title} logo" width="120" />\n\n`
    : '';

  let markdown = answers.theme === 'Visual Hero'
    ? `<div align="center">\n\n${logoMarkdown}# ${answers.title}\n\n**${answers.tagline}**\n\n${badges}\n\n</div>\n`
    : `${logoMarkdown}# ${answers.title}\n\n${badges ? `${badges}\n\n` : ''}**${answers.tagline}**\n`;

  if (answers.bannerPath?.trim()) {
    markdown += `\n![${answers.title} banner](${answers.bannerPath.trim()})\n`;
  }

  const introText = answers.description || metadata.description || `A ${metadata.language} project.`;
  markdown += `\n${introText}\n`;

  const thoughts = answers.thoughts;
  const hasThoughts = Boolean(
    thoughts && (thoughts.motivation.trim() || thoughts.keyDecision.trim() || thoughts.caveats.trim())
  );

  const hasScripts = metadata.scripts && Object.keys(metadata.scripts).length > 0;
  const hasInfra = Boolean(
    (metadata.dockerfiles && metadata.dockerfiles.length > 0) ||
    (metadata.ciWorkflows && metadata.ciWorkflows.length > 0)
  );
  const showArch = Boolean(answers.architectureDiagram && ((metadata.modules?.length ?? 0) > 0 || repo));
  const showAuthorRepos = Boolean(answers.authorRepos && (metadata.authorRepos?.length ?? 0) > 0 && metadata.owner);

  if (answers.theme === 'Comprehensive Docs') {
    markdown += '\n## Table of Contents\n\n';
    if (hasThoughts) markdown += '- [Why I Built This](#why-i-built-this)\n';
    if (showArch) markdown += '- [Architecture](#architecture)\n';
    markdown += '- [Installation](#installation)\n- [Usage](#usage)\n';
    if (hasScripts) markdown += '- [Available Scripts](#available-scripts)\n';
    if (answers.directoryTree) markdown += '- [Project Structure](#project-structure)\n';
    if (hasInfra) markdown += '- [Build & Deployment](#build--deployment)\n';
    if (showAuthorRepos) markdown += `- [More Projects by @${metadata.owner}](#more-projects-by-${metadata.owner.toLowerCase()})\n`;
    markdown += '- [Contributing](#contributing)\n- [License](#license)\n';
  }

  if (hasThoughts && thoughts) {
    markdown += '\n## Why I Built This\n\n';
    if (thoughts.motivation.trim()) {
      markdown += `${thoughts.motivation.trim()}\n`;
    }
    if (thoughts.keyDecision.trim()) {
      markdown += `\n${thoughts.keyDecision.trim()}\n`;
    }
    if (thoughts.caveats.trim()) {
      markdown += `\n> **Heads up:** ${thoughts.caveats.trim()}\n`;
    }
  }

  if (showArch) {
    markdown += `\n## Architecture\n\nClick any node in the diagram to jump directly to its source file.\n\n${buildClickableMermaid(metadata)}\n`;
  }

  markdown += `\n## Installation\n\n\`\`\`bash\n${metadata.installCommand}\n\`\`\`\n`;

  if (answers.powershell && metadata.powershellInstall) {
    markdown += `\n### Windows PowerShell\n\n\`\`\`powershell\n${metadata.powershellInstall}\n\`\`\`\n`;
  }

  markdown += `\n## Usage\n\n\`\`\`bash\n${metadata.runCommand}\n\`\`\`\n`;

  if (hasScripts && answers.theme !== 'Minimalist') {
    const scriptRows = Object.entries(metadata.scripts)
      .slice(0, 8)
      .map(([name, cmd]) => `- \`${metadata.packageManager} run ${name}\` — \`${cmd}\``)
      .join('\n');
    markdown += `\n## Available Scripts\n\n${scriptRows}\n`;
  }

  if (answers.directoryTree && metadata.folderTree) {
    markdown += `\n## Project Structure\n\n\`\`\`text\n${answers.title}/\n${metadata.folderTree}\n\`\`\`\n`;
  }

  if (hasInfra && answers.theme === 'Comprehensive Docs') {
    markdown += '\n## Build & Deployment\n\n';
    if (metadata.dockerfiles.length) {
      markdown += `- Container setup: ${metadata.dockerfiles.map((f) => `\`${f}\``).join(', ')}\n`;
    }
    if (metadata.ciWorkflows.length) {
      markdown += `- CI workflows: ${metadata.ciWorkflows.map((f) => `\`${f}\``).join(', ')}\n`;
    }
  }

  if (answers.collapsible) {
    markdown += '\n## Configuration\n\n<details>\n<summary>Environment Variables</summary>\n\n';
    markdown += metadata.envExample.length
      ? metadata.envExample.map((name) => `- \`${name}\``).join('\n')
      : 'No `.env.example` variables detected.';
    markdown += '\n\n</details>\n\n<details>\n<summary>Troubleshooting</summary>\n\n';
    markdown += thoughts?.caveats.trim()
      ? `${thoughts.caveats.trim()}\n\nIf dependencies fail to resolve, re-run \`${metadata.installCommand}\` and check your runtime version.\n\n`
      : `Re-run \`${metadata.installCommand}\` and verify your runtime and ${metadata.packageManager} versions match the project requirements.\n\n`;
    markdown += '</details>\n';
  }

  if (answers.contributors && repo) {
    markdown += `\n## Contributors\n\n[![Contributors](https://contrib.rocks/image?repo=${repo})](https://github.com/${repo}/graphs/contributors)\n`;
    if (metadata.github?.contributors.length) {
      const names = metadata.github.contributors
        .slice(0, 6)
        .map((c) => `[@${c.login}](${c.url})`)
        .join(', ');
      markdown += `\nThanks to ${names}.\n`;
    }
  }

  if (showAuthorRepos && metadata.authorRepos) {
    markdown += `\n## More Projects by @${metadata.owner}\n\n| Repository | Language | Stars | Description |\n| --- | --- | ---: | --- |\n`;
    for (const r of metadata.authorRepos.slice(0, 5)) {
      markdown += `| [${r.name}](${r.url}) | ${r.language} | ${r.stars} | ${r.description || '—'} |\n`;
    }
  }

  if (answers.showcase) {
    markdown += answers.demoSvg
      ? `\n## Demo\n\n![${answers.title} terminal demo](./assets/demo.svg)\n`
      : '\n## Demo\n\n<!-- Replace this placeholder with a screenshot or GIF: ![Demo](./demo.gif) -->\n';
  }

  markdown += '\n## Contributing\n\nIssues and pull requests are welcome. Open an issue first if you are planning a larger change.\n';
  markdown += `\n## License\n\nThis project is licensed under the **${metadata.license}** License.\n`;

  const shouldHumanize = answers.humanize !== false;
  const humanized = shouldHumanize ? humanizeMarkdown(markdown) : { markdown, changes: [] };

  return {
    markdown: humanized.markdown,
    humanizeChanges: humanized.changes,
    githubCommands: buildGitHubSyncCommands(metadata.owner, metadata.repo)
  };
}

export function generateREADME(options: GeneratedReadmeOptions): string {
  return generateREADMEWithReport(options).markdown;
}
