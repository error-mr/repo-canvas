import path from 'node:path';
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

function buildFileLink(file: string, repo: string, branch: string): string {
  return repo
    ? `[` + '`' + file + '`' + `](https://github.com/${repo}/blob/${encodeURIComponent(branch)}/${file})`
    : `\`${file}\``;
}

function renderWhatMakesDifferent(metadata: RepositoryMetadata, answers: PromptAnswers): string {
  const diffs = answers.uniqueness?.customDifferentiators ?? [];
  const study = metadata.study;
  const rows: Array<[string, string, string]> = [];

  if (study?.zeroDepModules.length) {
    const names = study.zeroDepModules.slice(0, 3).map((m) => `\`${path.posix.basename(m.file)}\``).join(', ');
    rows.push([
      'Core internals',
      'Often relies on heavy third-party wrapper SDKs',
      `Writes ${study.zeroDepModules.length} custom zero-dependency module(s) (${names})`
    ]);
  }
  if (diffs.some((d) => /offline|local-first|api key/i.test(d)) || study?.unconventionalChoices.some((u) => /API key|local/i.test(u))) {
    rows.push([
      'Setup & cost',
      'Requires paid cloud API keys before trying locally',
      'Runs locally first with zero mandatory paid API keys'
    ]);
  }
  if (diffs.some((d) => /safety|security|guardrail/i.test(d)) || study?.patterns.some((p) => p.category === 'security')) {
    rows.push([
      'Safety checks',
      'Passive warnings added only late in CI',
      'Built-in guardrails and validation rules inside the runtime'
    ]);
  }
  if (answers.powershell && metadata.powershellInstall) {
    rows.push([
      'Cross-OS start',
      'Bash-only setup steps that break on Windows',
      'Direct Bash and one-line Windows PowerShell commands'
    ]);
  }
  if (answers.architectureDiagram && (metadata.modules?.length ?? 0) > 0) {
    rows.push([
      'Code navigation',
      'Static folder lists that drift from real imports',
      'Clickable Mermaid architecture linked straight to source files'
    ]);
  }

  for (const d of diffs) {
    if (rows.length >= 5) break;
    const alreadyCovered = rows.some((r) => r[2].toLowerCase().includes(d.slice(0, 14).toLowerCase()));
    if (!alreadyCovered) {
      rows.push(['Author focus', 'Generic defaults', d]);
    }
  }

  if (!rows.length) return '';

  const lines = [
    '\n## What Makes This Different\n',
    `| Area | Typical Approach | ${answers.title} |`,
    '| --- | --- | --- |',
    ...rows.map(([area, typical, ours]) => `| ${area} | ${typical} | ${ours} |`)
  ];
  return `${lines.join('\n')}\n`;
}

function renderUnderTheHood(metadata: RepositoryMetadata, answers: PromptAnswers, repo: string): string {
  const study = metadata.study;
  const branch = metadata.github?.defaultBranch ?? 'main';
  const zeroDepMap = new Map((study?.zeroDepModules ?? []).map((m) => [m.file, m]));
  const moduleMap = new Map((metadata.modules ?? []).map((m) => [m.file, m]));

  const requested = answers.uniqueness?.spotlightModules?.length
    ? answers.uniqueness.spotlightModules
    : (study?.zeroDepModules.length
        ? study.zeroDepModules.map((m) => m.file)
        : (metadata.modules ?? []).slice(0, 5).map((m) => m.file));

  const uniqueFiles = Array.from(new Set(requested)).slice(0, 6);
  if (!uniqueFiles.length) return '';

  const rows = uniqueFiles.map((file) => {
    const z = zeroDepMap.get(file);
    const mod = moduleMap.get(file);
    const reason = z?.reason || mod?.role || 'Core repository module';
    const footprint = z ? `${z.lines} lines · 0 external npm deps` : (mod?.exports.length ? `Exports ${mod.exports.slice(0, 3).join(', ')}` : metadata.language);
    return `| ${buildFileLink(file, repo, branch)} | ${footprint} | ${reason} |`;
  });

  const note = study?.zeroDepModules.length && answers.adaptiveResponses?.explainCustomCode !== 'brief'
    ? `\nBuilt-from-scratch modules keep runtime dependencies minimal (${metadata.dependencies.length} package${metadata.dependencies.length === 1 ? '' : 's'}) and easy to audit.\n`
    : '';

  return `\n## Under the Hood\n${note}\n| Module | Footprint | Role |\n| --- | --- | --- |\n${rows.join('\n')}\n`;
}

export function generateREADMEWithReport({ metadata, answers }: GeneratedReadmeOptions): GeneratedReadmeReport {
  const repo = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : '';
  const repoUrl = repo ? `https://github.com/${repo}` : '';
  const study = metadata.study;
  const stylePreset = answers.uniqueness?.stylePreset;
  const isDarkShowcase = stylePreset === 'Dark-mode Interactive Showcase';
  const isDeepDive = stylePreset === 'Engineering Deep Dive';
  const effectiveTheme = stylePreset === 'Minimalist Hacker Card' ? 'Minimalist' : answers.theme;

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
    ? `<img src="${effectiveLogo}" alt="${answers.title} logo" width="${effectiveLogo.endsWith('.svg') ? '240' : '120'}" />\n\n`
    : '';

  let markdown = effectiveTheme === 'Visual Hero'
    ? `<div align="center">\n\n${logoMarkdown}# ${answers.title}\n\n**${answers.tagline}**\n\n${badges}\n\n</div>\n`
    : `${logoMarkdown}# ${answers.title}\n\n${badges ? `${badges}\n\n` : ''}**${answers.tagline}**\n`;

  if (answers.bannerPath?.trim()) {
    markdown += `\n![${answers.title} banner](${answers.bannerPath.trim()})\n`;
  }

  const introText = answers.description || metadata.description || `A ${metadata.language} project.`;
  markdown += `\n${introText}\n`;

  if (answers.uniqueness?.topHighlight?.trim()) {
    markdown += `\n> **Core focus:** ${answers.uniqueness.topHighlight.trim()}\n`;
  }

  const thoughts = answers.thoughts;
  const hasThoughts = Boolean(
    thoughts && (thoughts.motivation.trim() || thoughts.keyDecision.trim() || thoughts.caveats.trim())
  );
  const showDesignDecisions = Boolean(
    answers.uniqueness?.includeDesignDecisions !== false &&
    (hasThoughts || (study?.unconventionalChoices.length ?? 0) > 0 || answers.uniqueness?.audienceNote)
  );
  const showComparison = Boolean(
    answers.uniqueness?.includeComparisonTable !== false &&
    ((answers.uniqueness?.customDifferentiators?.length ?? 0) > 0 || (study && answers.uniqueness))
  );
  const showUnderTheHood = Boolean(
    answers.uniqueness?.includeUnderTheHood &&
    ((answers.uniqueness?.spotlightModules?.length ?? 0) > 0 || (study?.zeroDepModules.length ?? 0) > 0 || (metadata.modules?.length ?? 0) > 0)
  );

  const hasScripts = metadata.scripts && Object.keys(metadata.scripts).length > 0;
  const hasInfra = Boolean(
    (metadata.dockerfiles && metadata.dockerfiles.length > 0) ||
    (metadata.ciWorkflows && metadata.ciWorkflows.length > 0)
  );
  const showArch = Boolean(answers.architectureDiagram && ((metadata.modules?.length ?? 0) > 0 || repo));
  const showAuthorRepos = Boolean(answers.authorRepos && (metadata.authorRepos?.length ?? 0) > 0 && metadata.owner);

  if (effectiveTheme === 'Comprehensive Docs') {
    markdown += '\n## Table of Contents\n\n';
    if (showDesignDecisions || hasThoughts) markdown += '- [Design Decisions & Why I Built This](#design-decisions--why-i-built-this)\n';
    if (showComparison) markdown += '- [What Makes This Different](#what-makes-this-different)\n';
    if (showArch) markdown += '- [Architecture](#architecture)\n';
    if (showUnderTheHood) markdown += '- [Under the Hood](#under-the-hood)\n';
    markdown += '- [Installation](#installation)\n- [Usage](#usage)\n';
    if (hasScripts) markdown += '- [Available Scripts](#available-scripts)\n';
    if (answers.directoryTree) markdown += '- [Project Structure](#project-structure)\n';
    if (hasInfra) markdown += '- [Build & Deployment](#build--deployment)\n';
    if (showAuthorRepos) markdown += `- [More Projects by @${metadata.owner}](#more-projects-by-${metadata.owner.toLowerCase()})\n`;
    markdown += '- [Contributing](#contributing)\n- [License](#license)\n';
  }

  const demoSection = answers.showcase
    ? (answers.demoSvg
        ? `\n## Demo\n\n![${answers.title} terminal demo](./assets/demo.svg)\n`
        : '\n## Demo\n\n<!-- Replace this placeholder with a screenshot or GIF: ![Demo](./demo.gif) -->\n')
    : '';

  if (isDarkShowcase && demoSection) {
    markdown += demoSection;
  }

  if (hasThoughts && thoughts && !answers.uniqueness) {
    markdown += '\n## Why I Built This\n\n';
    if (thoughts.motivation.trim()) markdown += `${thoughts.motivation.trim()}\n`;
    if (thoughts.keyDecision.trim()) markdown += `\n${thoughts.keyDecision.trim()}\n`;
    if (thoughts.caveats.trim()) markdown += `\n> **Heads up:** ${thoughts.caveats.trim()}\n`;
  } else if (showDesignDecisions) {
    markdown += '\n## Design Decisions & Why I Built This\n\n';
    if (thoughts?.motivation.trim()) {
      markdown += `${thoughts.motivation.trim()}\n`;
    }
    if (thoughts?.keyDecision.trim()) {
      markdown += `\n- **Key trade-off:** ${thoughts.keyDecision.trim()}\n`;
    } else if (study?.unconventionalChoices.length) {
      markdown += `\n- **Architecture choice:** ${study.unconventionalChoices[0]}\n`;
    }
    if (answers.uniqueness?.audienceNote) {
      markdown += `- **Built for:** ${answers.uniqueness.audienceNote}\n`;
    }
    if (thoughts?.caveats.trim()) {
      markdown += `\n> **Heads up:** ${thoughts.caveats.trim()}\n`;
    }
  }

  if (showComparison) {
    markdown += renderWhatMakesDifferent(metadata, answers);
  }

  if (isDeepDive && showUnderTheHood) {
    markdown += renderUnderTheHood(metadata, answers, repo);
  }

  if (showArch) {
    markdown += `\n## Architecture\n\nClick any node in the diagram to jump directly to its source file.\n\n${buildClickableMermaid(metadata)}\n`;
  }

  if (!isDeepDive && showUnderTheHood) {
    markdown += renderUnderTheHood(metadata, answers, repo);
  }

  markdown += `\n## Installation\n\n\`\`\`bash\n${metadata.installCommand}\n\`\`\`\n`;

  if (answers.powershell && metadata.powershellInstall) {
    markdown += `\n### Windows PowerShell\n\n\`\`\`powershell\n${metadata.powershellInstall}\n\`\`\`\n`;
  }

  markdown += `\n## Usage\n\n\`\`\`bash\n${metadata.runCommand}\n\`\`\`\n`;

  if (hasScripts && effectiveTheme !== 'Minimalist') {
    const scriptRows = Object.entries(metadata.scripts)
      .slice(0, 8)
      .map(([name, cmd]) => `- \`${metadata.packageManager} run ${name}\` — \`${cmd}\``)
      .join('\n');
    markdown += `\n## Available Scripts\n\n${scriptRows}\n`;
  }

  if (answers.directoryTree && metadata.folderTree) {
    markdown += `\n## Project Structure\n\n\`\`\`text\n${answers.title}/\n${metadata.folderTree}\n\`\`\`\n`;
  }

  if (hasInfra && effectiveTheme === 'Comprehensive Docs') {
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

  if (!isDarkShowcase && demoSection) {
    markdown += demoSection;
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
