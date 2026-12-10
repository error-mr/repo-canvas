<div align="center">

# repo-canvas

**Generate polished GitHub READMEs from real local repository metadata.**

[![Stars](https://img.shields.io/github/stars/error-mr/repo-canvas)](https://github.com/error-mr/repo-canvas/stargazers)
[![Forks](https://img.shields.io/github/forks/error-mr/repo-canvas)](https://github.com/error-mr/repo-canvas/forks)
[![Issues](https://img.shields.io/github/issues/error-mr/repo-canvas)](https://github.com/error-mr/repo-canvas/issues)
[![License](https://img.shields.io/github/license/error-mr/repo-canvas)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org)

</div>

## Overview

`repo-canvas` is an interactive Node.js and TypeScript CLI that inspects a local repository and generates attractive GitHub-Flavored Markdown. It combines deterministic repository scanning with optional AI refinement, IDE handoff, and an offline template fallback.

## Features

- Detect GitHub owner/repository from `.git/config`
- Scan package, runtime, dependency, environment, and license metadata
- Infer package-manager installation and run commands
- Generate an ASCII folder tree while excluding generated and hidden directories
- Choose Visual Hero, Minimalist, or Comprehensive Docs layouts
- Add Shields.io badges, `<details>` sections, contributor grids, and demo placeholders
- Delegate README refinement to Claude, Codex, GitHub Copilot, API providers, or Ollama
- Prepare prompts for Antigravity, Cursor, or VS Code Copilot
- Safely overwrite or save a separate `README.generated.md`

## Installation

```bash
npm install
npm run build
npm install --global .
```

## Usage

Run interactively in a repository:

```bash
repo-canvas
```

Use an installed AI agent:

```bash
repo-canvas --agent claude
repo-canvas --agent codex
repo-canvas --agent "gh copilot"
```

Use API or Ollama configuration:

```bash
OPENAI_API_KEY=... repo-canvas --agent api
OLLAMA_HOST=http://127.0.0.1:11434 repo-canvas --agent ollama
```

Use the offline generator:

```bash
repo-canvas --offline
```

Prepare an IDE handoff:

```bash
repo-canvas --handoff antigravity
repo-canvas --handoff cursor
repo-canvas --handoff vscode-copilot
```

## Project Structure

```text
repo-canvas/
├── src/
│   ├── ai.ts
│   ├── generator.ts
│   ├── index.ts
│   ├── output.ts
│   ├── prompts.ts
│   ├── scanner.ts
│   └── types.ts
├── LICENSE
├── package.json
├── README.md
└── tsconfig.json
```

## Development

```bash
npm install
npm run dev
npm run build
```

## Contributing

Issues and pull requests are welcome. Open an issue before proposing a significant change.

## License

Licensed under the [MIT License](LICENSE).
