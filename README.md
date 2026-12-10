<div align="center">

# repo-canvas

**Scan your local repo and GitHub, add your own thoughts, and generate a human-sounding README with zero API keys.**

[![Stars](https://img.shields.io/github/stars/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas/stargazers)
[![Forks](https://img.shields.io/github/forks/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas/forks)
[![Issues](https://img.shields.io/github/issues/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas/issues)
[![License](https://img.shields.io/github/license/error-mr/repo-canvas?style=flat-square)](LICENSE)
[![Top Language](https://img.shields.io/github/languages/top/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas)
[![Node](https://img.shields.io/badge/node-%3E%3D18-16a34a?style=flat-square)](package.json)

[Quick Start](#quick-start) · [Interactive Demo](#video--interactive-demo) · [Why I Built This](#why-i-built-this) · [Free Coding Agents](#free-coding-agents-zero-api-keys) · [Web Studio](#web-studio)

</div>

---

`repo-canvas` is a Node.js and TypeScript CLI (plus a synced local web studio) that reads your repository, pulls matching GitHub metadata at the same time, asks for your own thoughts as the creator, runs a [`blader/humanizer`](https://github.com/blader/humanizer)-style prose pass to strip AI clichés, and writes a clean `README.md`.

It never asks for paid API keys. You can run it offline, sync directly with free coding agents you already have installed, or hand off a prompt bundle to your editor.

## Video & Interactive Demo

![repo-canvas CLI walkthrough](./assets/demo.svg)

<details>
<summary>Want to embed an MP4 video walkthrough on GitHub?</summary>

GitHub renders native HTML5 video players automatically when you drag and drop an `.mp4` or `.mov` file into an issue, PR, or README editor on github.com:

1. Record a short terminal or Web Studio clip (`npm run cli` or `npm run dev`).
2. Drop the `.mp4` into the GitHub README editor to get a `https://github.com/user-attachments/assets/...` link, or link a GIF like `![Demo](./assets/demo.gif)`.
3. Keep `./assets/demo.svg` as a fast, crisp fallback that loads everywhere with zero external video hosting.

</details>

## Why I Built This

Most README generators either ask for a paid API key upfront or spit out cookie-cutter templates full of empty hype words like *"cutting-edge"*, *"seamless"*, and *"game-changing"*. Developers spot that tone immediately and tune out.

I built `repo-canvas` around three practical ideas:

1. **Read the real codebase and GitHub together** — manifests, scripts, Dockerfiles, CI workflows, `.env.example`, folder structure, and live GitHub stars/contributors.
2. **Ask the creator what actually matters** — a short prompt asks why you built the project, what trade-off you made, and any caveats users should know before installing.
3. **Humanize the prose automatically** — a built-in pass modeled on [`blader/humanizer`](https://github.com/blader/humanizer) (Wikipedia's *Signs of AI Writing*) strips promotional filler so the README sounds like an engineer wrote it.

## How It Works

```mermaid
flowchart LR
  A[Local Repository] --> C[Merged Context]
  B[GitHub API / gh CLI] --> C
  C --> D[Wizard + Creator Thoughts]
  D --> E[blader/humanizer Pass]
  E --> F{Output Mode}
  F -->|Offline| G[README.md / README.generated.md]
  F -->|Free CLI Agent| H[opencode · gemini · aider · goose · claude · codex · ollama]
  F -->|IDE Handoff| I[antigravity · cursor · vscode-copilot · windsurf]
  H --> E
```

## Quick Start

Run directly with `npx` in any project folder:

```bash
npx repo-canvas
```

Or install globally from source:

```bash
git clone https://github.com/error-mr/repo-canvas.git
cd repo-canvas
npm install
npm run build
npm install --global .
```

### Everyday CLI Commands

```bash
# Interactive wizard (scans local repo + GitHub remote automatically)
repo-canvas

# Sync simultaneously with any GitHub repository or URL
repo-canvas --repo error-mr/repo-canvas

# Refine with a free coding agent (no API key prompted)
repo-canvas --agent opencode
repo-canvas --agent gemini
repo-canvas --agent aider
repo-canvas --agent ollama

# Prepare an IDE handoff bundle (.repo-canvas/handoff.md)
repo-canvas --handoff antigravity
repo-canvas --handoff cursor
repo-canvas --handoff vscode-copilot
repo-canvas --handoff windsurf

# Run purely offline with the built-in humanizer pass
repo-canvas --offline

# Write to a custom path or skip the humanizer pass
repo-canvas -o README.generated.md --no-humanize
```

## Interactive Feature Explorer

Click any section below to inspect what `repo-canvas` generates and supports.

<details>
<summary>1. Simultaneous Local + GitHub Scanner</summary>

- Reads `.git/config` and optionally accepts `--repo owner/repo` or a full GitHub URL.
- Detects language, package manager (`npm`, `pnpm`, `yarn`, `bun`, `pip`, `cargo`, `go`), dependencies, `package.json` scripts, and `LICENSE`.
- Scans `Dockerfile` / `compose.yml`, `.github/workflows/*.yml`, `.env.example` keys, entry-point exports, and builds a clean ASCII folder tree (skipping `node_modules`, `.git`, `dist`, and hidden folders).
- Pulls live GitHub repo data (stars, forks, open issues, default branch, topics, latest release, and contributors) via `gh` CLI or the public GitHub REST API with zero keys required.
- Generates ready-to-run `git` and `gh pr create` commands when your workspace is linked to GitHub.

</details>

<details>
<summary>2. Free Coding Agents (Zero API Keys)</summary>

`repo-canvas` probes your `PATH` and local Ollama instance automatically, then sends your merged repo context, Creator's Thoughts, and `blader/humanizer` writing rules to whichever free tool you pick:

| Agent | Flag | Free Tier / Setup |
| --- | --- | --- |
| **OpenCode CLI** | `--agent opencode` | Free open-source CLI with built-in free cloud & local models (`npm i -g @opencode/cli@latest`) |
| **Antigravity** | `--agent antigravity` / `--handoff antigravity` | Free agentic IDE & handoff bundle |
| **Gemini CLI** | `--agent gemini` | Free tier via personal Google account (`npm i -g @google/gemini-cli`) |
| **Aider** | `--agent aider` | Open-source terminal coding agent (`pip install aider-chat`) |
| **Goose** | `--agent goose` | Open-source extensible local coding agent (`brew install block-goose-cli`) |
| **Local Ollama** | `--agent ollama` | 100% free offline local models (`ollama pull llama3.2`) |
| **Claude Code CLI** | `--agent claude` | Uses your existing local Claude CLI session |
| **OpenAI Codex CLI** | `--agent codex` | Uses your existing local Codex CLI session |
| **GitHub Copilot CLI** | `--agent "gh copilot"` | Uses your local `gh copilot` extension |

</details>

<details>
<summary>3. Humanizer Prose Pass (blader/humanizer rules)</summary>

Every draft can pass through a deterministic filter modeled on [`blader/humanizer`](https://github.com/blader/humanizer) before it hits disk—and those same rules are embedded into every agent and IDE handoff prompt.

| Before (typical AI draft) | After (`repo-canvas` humanizer) |
| --- | --- |
| *"In today's fast-paced ecosystem, this cutting-edge tool seamlessly empowers developers to leverage robust workflows."* | *"This current tool directly helps developers to use reliable workflows."* |

Code blocks, inline code, URLs, and Markdown links are preserved untouched.

</details>

<details>
<summary>4. Layout Themes & Interactive Widgets</summary>

- **Visual Hero** — Centered header, tagline, Shields.io badges, and clean section rhythm.
- **Minimalist** — Short, practical documentation without extra ceremony.
- **Comprehensive Docs** — Table of contents, script list, and CI/Docker build notes.
- **Toggleable Widgets** — Shields.io badges (`Stars`, `Forks`, `Issues`, `License`, `Top Language`), ASCII directory tree, collapsible `<details>` env & troubleshooting blocks, GitHub contributor grid, and demo showcase.

</details>

## Web Studio

Prefer editing in a browser with live GFM preview, a Humanizer diff audit, and one-click GitHub repo lookup? Start the local web studio:

```bash
npm run dev
```

Then open `http://localhost:3000`. It uses the exact same scanner, generator, humanizer, and agent modules as the CLI.

## Project Structure

```text
repo-canvas/
├── assets/
│   └── demo.svg             # Animated CLI walkthrough for GitHub
├── public/
│   └── index.html           # Interactive README Web Studio UI
├── src/
│   ├── ai.ts                # Free coding agent probing & execution
│   ├── generator.ts         # Markdown, badges, Creator Thoughts & report
│   ├── github.ts            # Simultaneous GitHub API / gh CLI sync
│   ├── handoff.ts           # IDE handoff prompt builder
│   ├── humanizer.ts         # blader/humanizer prose filter & rules
│   ├── index.ts             # CLI entrypoint (npx repo-canvas)
│   ├── output.ts            # Safe README writer
│   ├── prompts.ts           # @clack/prompts interactive terminal wizard
│   ├── scanner.ts           # Local repo, CI, Docker & entry-point scanner
│   ├── server.ts            # Local HTTP server for Web Studio (port 3000)
│   └── types.ts             # Shared TypeScript interfaces
├── test/
│   ├── generator.test.mjs
│   ├── github.test.mjs
│   ├── humanizer.test.mjs
│   └── scanner.test.mjs
├── package.json
└── tsconfig.json
```

## Configuration & Troubleshooting

<details>
<summary>Environment Variables (Optional — Local Ollama Only)</summary>

No API keys are required. If you run local Ollama on a non-default host or model, copy `.env.example` or export:

- `PORT` — Web studio port (default `3000`)
- `OLLAMA_HOST` — Local Ollama endpoint (default `http://127.0.0.1:11434`)
- `OLLAMA_MODEL` — Ollama model tag (default `llama3.2`)

</details>

<details>
<summary>Troubleshooting</summary>

- **Non-interactive shells / CI**: `@clack/prompts` requires a TTY. Use `npm run dev` for the browser studio, or `--handoff` to generate prompt bundles without interactive prompts.
- **GitHub rate limits on public API**: Install and authenticate the official `gh` CLI (`gh auth login`). `repo-canvas` detects `gh` automatically and uses it before falling back to unauthenticated REST calls.
- **Overwrite protection**: Running the CLI in a directory that already has a `README.md` always asks whether to overwrite, save as `README.generated.md`, or cancel.

</details>

## Development

```bash
npm install
npm run lint
npm test
npm run dev
```

## Contributors

[![Contributors](https://contrib.rocks/image?repo=error-mr/repo-canvas)](https://github.com/error-mr/repo-canvas/graphs/contributors)

Issues and pull requests are welcome. Open an issue first if you are planning a larger change.

## License

This project is licensed under the **MIT** License. See [LICENSE](LICENSE) for details.
