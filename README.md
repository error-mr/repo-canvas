# repo-canvas

A Node.js and TypeScript CLI for generating attractive, repository-aware README files.

## Requirements

- Node.js 18 or newer
- npm, pnpm, yarn, or bun

## Installation

```bash
npm install
npm run build
npm install --global .
```

## Usage

```bash
repo-canvas
repo-canvas --offline
repo-canvas --agent claude
repo-canvas --agent codex
repo-canvas --agent "gh copilot"
repo-canvas --handoff cursor
```

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

## Documentation

- Interactive `@clack/prompts` wizard
- Repository metadata scanner
- Visual Hero, Minimalist, and Comprehensive Docs themes
- Shields.io badges and optional contributor widgets
- Claude, Codex, GitHub Copilot, API, Ollama, IDE, and offline modes

## License

MIT
