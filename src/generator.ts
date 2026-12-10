import type { PromptAnswers } from './prompts.js';
import type { RepositoryMetadata } from './types.js';

export interface GeneratedReadmeOptions { metadata: RepositoryMetadata; answers: PromptAnswers }

export function generateREADME({ metadata, answers }: GeneratedReadmeOptions): string {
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

  let markdown = answers.theme === 'Visual Hero'
    ? `<div align="center">\n\n# ${answers.title}\n\n**${answers.tagline}**\n\n${badges}\n\n</div>\n`
    : `# ${answers.title}\n\n${badges ? `${badges}\n\n` : ''}**${answers.tagline}**\n`;

  markdown += `\n${answers.description || metadata.description || 'A modern open-source project.'}\n`;

  if (answers.theme === 'Comprehensive Docs') {
    markdown += '\n## Table of Contents\n\n- [Installation](#installation)\n- [Usage](#usage)';
    if (answers.directoryTree) markdown += '\n- [Project Structure](#project-structure)';
    markdown += '\n- [Contributing](#contributing)\n- [License](#license)\n';
  }

  markdown += `\n## Installation\n\n\`\`\`bash\n${metadata.installCommand}\n\`\`\`\n\n## Usage\n\n\`\`\`bash\n${metadata.runCommand}\n\`\`\`\n`;

  if (answers.directoryTree) {
    markdown += `\n## Project Structure\n\n\`\`\`text\n${answers.title}/\n${metadata.folderTree}\n\`\`\`\n`;
  }

  if (answers.collapsible) {
    markdown += '\n## Configuration\n\n<details>\n<summary>Environment Variables</summary>\n\n';
    markdown += metadata.envExample.length
      ? metadata.envExample.map((name) => `- \`${name}\``).join('\n')
      : 'No `.env.example` variables detected.';
    markdown += '\n\n</details>\n\n<details>\n<summary>Troubleshooting</summary>\n\nRe-run the installation command and verify that your runtime and package manager versions are compatible.\n\n</details>\n';
  }

  if (answers.contributors && repo) {
    markdown += `\n## Contributors\n\n[![Contributors](https://contrib.rocks/image?repo=${repo})](https://github.com/${repo}/graphs/contributors)\n`;
  }

  if (answers.showcase) {
    markdown += '\n## Demo\n\n<!-- Replace this placeholder with a screenshot or GIF: ![Demo](./demo.gif) -->\n';
  }

  markdown += '\n## Contributing\n\nIssues and pull requests are welcome. Open an issue before proposing a significant change.\n';
  markdown += `\n## License\n\nThis project is licensed under the **${metadata.license}** License.\n`;
  return markdown;
}
