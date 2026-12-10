import type { ProjectMetadata } from './types.js';
import type { PromptAnswers } from './prompts.js';

export interface GeneratedReadmeOptions {
  metadata: ProjectMetadata;
  answers: PromptAnswers;
}

export function generateREADME({ metadata, answers }: GeneratedReadmeOptions): string {
  const repo = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : '';
  const badges = answers.badges && repo
    ? `[![Stars](https://img.shields.io/github/stars/${repo})](https://github.com/${repo}/stargazers)\n[![Forks](https://img.shields.io/github/forks/${repo})](https://github.com/${repo}/forks)\n[![Issues](https://img.shields.io/github/issues/${repo})](https://github.com/${repo}/issues)\n[![License](https://img.shields.io/github/license/${repo})](LICENSE)\n`
    : '';

  const header = answers.theme === 'Visual Hero'
    ? `<div align="center">

# ${answers.title}

**${answers.tagline}**

${badges}

</div>
`
    : `# ${answers.title}\n\n${badges ? badges + '\n' : ''}**${answers.tagline}**\n`;

  let readme = `${header}\n${answers.description || metadata.description}\n\n`;

  if (answers.theme === 'Comprehensive Docs') {
    readme += `## Table of Contents\n\n- [Installation](#installation)\n- [Usage](#usage)\n- [Project Structure](#project-structure)\n- [Contributing](#contributing)\n\n`;
  }

  readme += `## Installation\n\n\`\`\`bash\n${metadata.installCommand}\n\`\`\`\n\n## Usage\n\n\`\`\`bash\n${metadata.runCommand}\n\`\`\`\n`;

  if (answers.directoryTree) {
    readme += `\n## Project Structure\n\n\`\`\`text\n${answers.title}/\n${metadata.folderTree}\n\`\`\`\n`;
  }

  if (answers.collapsible) {
    readme += `\n## Configuration\n\n<details>\n<summary>Environment Variables</summary>\n\n${metadata.envExample.length ? metadata.envExample.map((name) => `- \`${name}\``).join('\n') : 'No `.env.example` variables detected.'}\n\n</details>\n\n<details>\n<summary>Troubleshooting</summary>\n\nRe-run the installation command and verify your runtime and package manager versions.\n\n</details>\n`;
  }

  if (answers.contributors && repo) {
    readme += `\n## Contributors\n\n[![Contributors](https://contrib.rocks/image?repo=${repo})](https://github.com/${repo}/graphs/contributors)\n`;
  }

  if (answers.showcase) {
    readme += `\n## Demo\n\n<!-- Add a screenshot or GIF here: ![Demo](./demo.gif) -->\n`;
  }

  readme += `\n## Contributing\n\nIssues and pull requests are welcome. Please open an issue to discuss significant changes.\n\n## License\n\nThis project is licensed under the **${metadata.license}** License.\n`;
  return readme;
}
