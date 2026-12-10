<div align="center">

<img src="./public/assets/aistudio/image_98febf27_6b6289df.jpg" alt="repo-canvas logo" width="136" />

# repo-canvas

**Scan your local repo and GitHub, add your own thoughts, and generate a human-sounding README with clickable architecture diagrams, animated SVG demos, and zero API keys.**

[![Stars](https://img.shields.io/github/stars/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas/stargazers)
[![Forks](https://img.shields.io/github/forks/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas/forks)
[![Issues](https://img.shields.io/github/issues/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas/issues)
[![License](https://img.shields.io/github/license/error-mr/repo-canvas?style=flat-square)](LICENSE)
[![Top Language](https://img.shields.io/github/languages/top/error-mr/repo-canvas?style=flat-square)](https://github.com/error-mr/repo-canvas)
[![Node](https://img.shields.io/badge/node-%3E%3D18-16a34a?style=flat-square)](package.json)

[Quick Start](#quick-start) · [Interactive Demo](#video--interactive-demo) · [Clickable Architecture](#clickable-architecture) · [Why I Built This](#why-i-built-this) · [Free Coding Agents](#free-coding-agents-zero-api-keys) · [Web Studio](#web-studio)

</div>

---

`repo-canvas` is a Node.js and TypeScript CLI plus a synced local web studio that scans your codebase and GitHub metadata simultaneously, asks for your own thoughts as the creator, runs a [`blader/humanizer`](https://github.com/blader/humanizer)-style prose filter to remove AI clichés, and builds a complete documentation suite—without ever asking for paid API keys.

## Video & Interactive Demo

![repo-canvas animated terminal walkthrough](./assets/demo.svg)

<details>
<summary>Want to embed an MP4 video or generate an animated demo.svg for your own repo?</summary>

- **Auto-generate `demo.svg` for any repo**: Run `repo-canvas --demo-svg` (or click **Save assets/demo.svg** in the Web Studio) to generate a custom animated terminal SVG tailored to your repo's install command, run command, PowerShell snippet, and logo.
- **Embed a native GitHub MP4 video**: Drag and drop an `.mp4` or `.mov` screen recording directly into the GitHub README editor to attach a native video player, and keep `./assets/demo.svg` as a crisp fallback everywhere.

</details>

## Why I Built This

Most README generators either ask for a paid API key upfront or output generic marketing fluff full of words like `cutting-edge`, `seamless`, and `game-changing`. Developers spot that tone right away and skip past it.

I built `repo-canvas` around four practical habits:

1. **Read the real codebase and GitHub at the same time** — manifests, scripts, Dockerfiles, CI workflows, `.env.example`, module imports, and live GitHub metadata.
2. **Capture the creator's own voice** — a quick prompt asks why you built the project, what trade-off you chose, and any rough edges users should know.
3. **Humanize the prose automatically** — a built-in filter modeled on [`blader/humanizer`](https://github.com/blader/humanizer) (Wikipedia's *Signs of AI Writing*) strips promotional filler so the README reads like an engineer wrote it.
4. **Ship everything needed around the README** — clickable Mermaid architecture graphs, auto-generated SVG logos when none exist, animated terminal demos, Windows PowerShell install commands, `CONTRIBUTING.md`, `CHANGELOG.md`, and a GitHub Action checker.

## Clickable Architecture

Click any module node below on GitHub to jump straight to its source file, or open the **Architecture** tab in the Web Studio (`npm run dev`) to inspect exports, dependencies, and live source code inline.

```mermaid
flowchart TB
  src_index_ts["index.ts\nCLI / application entrypoint"]
  src_prompts_ts["prompts.ts\nInteractive terminal wizard"]
  src_scanner_ts["scanner.ts\nLocal codebase & manifest scanner"]
  src_github_ts["github.ts\nSimultaneous GitHub API & gh CLI sync"]
  src_generator_ts["generator.ts\nMarkdown, badge & diagram generator"]
  src_humanizer_ts["humanizer.ts\nblader/humanizer anti-AI prose filter"]
  src_assets_ts["assets.ts\nSVG logo & animated demo generator"]
  src_docs_ts["docs.ts\nCompanion docs & completeness audit"]
  src_ai_ts["ai.ts\nZero-key coding agent orchestrator"]
  src_handoff_ts["handoff.ts\nIDE handoff prompt builder"]
  src_output_ts["output.ts\nSafe README file writer"]
  src_server_ts["server.ts\nHTTP server & Web Studio API"]

  src_index_ts --> src_prompts_ts
  src_index_ts --> src_scanner_ts
  src_index_ts --> src_generator_ts
  src_index_ts --> src_assets_ts
  src_index_ts --> src_docs_ts
  src_index_ts --> src_ai_ts
  src_index_ts --> src_output_ts
  src_scanner_ts --> src_github_ts
  src_generator_ts --> src_docs_ts
  src_generator_ts --> src_humanizer_ts
  src_generator_ts --> src_github_ts
  src_ai_ts --> src_humanizer_ts
  src_handoff_ts --> src_humanizer_ts
  src_docs_ts --> src_humanizer_ts
  src_server_ts --> src_scanner_ts
  src_server_ts --> src_generator_ts
  src_server_ts --> src_assets_ts
  src_server_ts --> src_docs_ts
  src_server_ts --> src_ai_ts
  src_server_ts --> src_handoff_ts

  click src_index_ts "https://github.com/error-mr/repo-canvas/blob/main/src/index.ts" "Open src/index.ts"
  click src_prompts_ts "https://github.com/error-mr/repo-canvas/blob/main/src/prompts.ts" "Open src/prompts.ts"
  click src_scanner_ts "https://github.com/error-mr/repo-canvas/blob/main/src/scanner.ts" "Open src/scanner.ts"
  click src_github_ts "https://github.com/error-mr/repo-canvas/blob/main/src/github.ts" "Open src/github.ts"
  click src_generator_ts "https://github.com/error-mr/repo-canvas/blob/main/src/generator.ts" "Open src/generator.ts"
  click src_humanizer_ts "https://github.com/error-mr/repo-canvas/blob/main/src/humanizer.ts" "Open src/humanizer.ts"
  click src_assets_ts "https://github.com/error-mr/repo-canvas/blob/main/src/assets.ts" "Open src/assets.ts"
  click src_docs_ts "https://github.com/error-mr/repo-canvas/blob/main/src/docs.ts" "Open src/docs.ts"
  click src_ai_ts "https://github.com/error-mr/repo-canvas/blob/main/src/ai.ts" "Open src/ai.ts"
  click src_handoff_ts "https://github.com/error-mr/repo-canvas/blob/main/src/handoff.ts" "Open src/handoff.ts"
  click src_output_ts "https://github.com/error-mr/repo-canvas/blob/main/src/output.ts" "Open src/output.ts"
  click src_server_ts "https://github.com/error-mr/repo-canvas/blob/main/src/server.ts" "Open src/server.ts"
```

## Quick Start

### Bash / macOS / Linux

```bash
npx repo-canvas
```

Or install from source:

```bash
git clone https://github.com/error-mr/repo-canvas.git
cd repo-canvas
npm install
npm run build
npm install --global .
```

### Windows PowerShell

Run directly from GitHub on Windows without cloning first:

```powershell
npx github:error-mr/repo-canvas
```

Or clone, build, and install globally in one PowerShell line:

```powershell
git clone https://github.com/error-mr/repo-canvas.git; Set-Location repo-canvas; npm install; npm run build; npm install --global .
```

### Common CLI Workflows

```bash
# Sync simultaneously with a GitHub repo and run the wizard
repo-canvas --repo error-mr/repo-canvas

# Generate README + animated demo.svg + auto-logo + companion docs + run link audit
repo-canvas --demo-svg --auto-logo --docs --check

# Watch local files and update README.md automatically as code changes
repo-canvas --watch

# Refine with a free coding agent (zero API keys needed)
repo-canvas --agent opencode
repo-canvas --agent gemini
repo-canvas --agent aider
repo-canvas --agent goose
repo-canvas --agent ollama

# Prepare an IDE handoff bundle (.repo-canvas/handoff.md)
repo-canvas --handoff antigravity
repo-canvas --handoff cursor
repo-canvas --handoff vscode-copilot
repo-canvas --handoff windsurf

# Run offline using the built-in blader/humanizer template
repo-canvas --offline
```

## Interactive Feature Explorer

<details>
<summary>1. Simultaneous Local + GitHub Scanner &amp; Author Discovery</summary>

- Inspects `.git/config`, manifests (`package.json`, `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`), `package.json` scripts, `Dockerfile` / `compose.yml`, `.github/workflows/*.yml`, `.env.example`, image assets, and git commit history.
- Maps module imports and exports under `src/` to generate clickable Mermaid architecture graphs.
- Fetches live GitHub repository metadata (stars, forks, issues, releases, topics, contributors) plus other public repositories by the same GitHub author (`More Projects by @owner`).

</details>

<details>
<summary>2. Free Coding Agents (Zero API Keys)</summary>

`repo-canvas` checks your `PATH` and local Ollama instance automatically, then hands over your merged repository context, Creator's Thoughts, and `blader/humanizer` writing rules:

| Agent | Flag | Free Tier / Setup |
| --- | --- | --- |
| **OpenCode CLI** | `--agent opencode` | Free open-source CLI with built-in free cloud & local models (`npm i -g @opencode/cli@latest`) |
| **Antigravity** | `--agent antigravity` / `--handoff antigravity` | Free agentic IDE & handoff bundle |
| **Gemini CLI** | `--agent gemini` | Free tier with personal Google account (`npm i -g @google/gemini-cli`) |
| **Aider** | `--agent aider` | Open-source terminal coding agent (`pip install aider-chat`) |
| **Goose** | `--agent goose` | Open-source local coding agent (`brew install block-goose-cli`) |
| **Local Ollama** | `--agent ollama` | 100% free offline local models (`ollama pull llama3.2`) |
| **Claude Code CLI** | `--agent claude` | Uses your existing local Claude CLI session |
| **OpenAI Codex CLI** | `--agent codex` | Uses your existing local Codex CLI session |
| **GitHub Copilot CLI** | `--agent "gh copilot"` | Uses your local `gh copilot` extension |

</details>

<details>
<summary>3. Auto-Logo Fallback, Animated SVG Demo &amp; Companion Docs</summary>

- **Logo Picker + Auto-SVG**: Picks your existing logo asset automatically, or generates a clean SVG emblem (`assets/logo.svg`) from the project initials and language color if none is found.
- **Per-Repo Animated `demo.svg`**: Generates an animated terminal walkthrough SVG (`assets/demo.svg`) showing the repository's install, run, and PowerShell commands.
- **Companion Docs (`--docs`)**: Writes `CONTRIBUTING.md`, `CHANGELOG.md` (from git commit history), and `.github/workflows/repo-canvas.yml` to verify README links on every push.
- **Completeness & Link Checker (`--check`)**: Validates headings, install & PowerShell blocks, license attribution, `.env.example` coverage, relative file links on disk, and `blader/humanizer` prose quality.

</details>

<details>
<summary>4. Humanizer Prose Filter (blader/humanizer rules)</summary>

```markdown
Before: "In today's fast-paced ecosystem, this cutting-edge tool seamlessly empowers developers to leverage robust workflows."
After:  "This current tool directly helps developers to use reliable workflows."
```

Code blocks, inline code, URLs, and Markdown links are left completely untouched.

</details>

## Web Studio

Start the synced interactive browser studio on port `3000`:

```bash
npm run dev
```

Inside the studio you can sync any local or GitHub repository, edit Creator's Thoughts live, click any module node in the **Architecture** view to inspect its exports and source code, preview the auto-generated SVG logo and animated `demo.svg`, audit relative links, run the Humanizer sandbox, copy Windows PowerShell install lines, and export `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, and `.github/workflows/repo-canvas.yml`.

## Project Structure

```text
repo-canvas/
├── assets/
│   └── demo.svg             # Animated CLI walkthrough SVG
├── public/
│   ├── assets/aistudio/     # Project logo assets
│   └── index.html           # Interactive README Web Studio
├── src/
│   ├── ai.ts                # Zero-key free coding agent orchestrator
│   ├── assets.ts            # Auto-logo & animated demo SVG generators
│   ├── docs.ts              # Clickable Mermaid, completeness audit & docs
│   ├── generator.ts         # Markdown, badges, PowerShell & author repos
│   ├── github.ts            # Simultaneous GitHub API & gh CLI sync
│   ├── handoff.ts           # IDE handoff prompt builder
│   ├── humanizer.ts         # blader/humanizer prose filter & rules
│   ├── index.ts             # CLI entrypoint & --watch runner
│   ├── output.ts            # Safe README writer
│   ├── prompts.ts           # @clack/prompts interactive terminal wizard
│   ├── scanner.ts           # Local repo, modules, assets & git scanner
│   ├── server.ts            # HTTP server for the Web Studio (port 3000)
│   └── types.ts             # Shared TypeScript interfaces
├── test/
│   ├── docs.test.mjs
│   ├── generator.test.mjs
│   ├── github.test.mjs
│   ├── humanizer.test.mjs
│   └── scanner.test.mjs
├── package.json
└── tsconfig.json
```

## More Projects by @error-mr

| Repository | Language | Stars | Description |
| --- | --- | ---: | --- |
| [loopHoles](https://github.com/error-mr/loopHoles) | TypeScript | 0 | An AI-powered coding assistant and defensive security scanner that detects code bugs, firewall gaps, and website misconfigurations. |

## Configuration & Troubleshooting

<details>
<summary>Environment Variables (Optional — Local Ollama Only)</summary>

No API keys are required. Optional local variables in `.env.example`:

- `PORT` — Web studio port (default `3000`)
- `OLLAMA_HOST` — Local Ollama endpoint (default `http://127.0.0.1:11434`)
- `OLLAMA_MODEL` — Ollama model tag (default `llama3.2`)

</details>

<details>
<summary>Troubleshooting</summary>

- **Non-interactive shells / CI**: `@clack/prompts` requires a TTY. Use `npm run dev` for the browser studio, `--check --offline` in CI, or `--handoff` to generate prompt bundles.
- **GitHub rate limits**: Authenticate with `gh auth login`. `repo-canvas` detects `gh` automatically before falling back to public GitHub REST requests.
- **Overwrite safety**: Running the CLI when `README.md` already exists always prompts to overwrite, save as `README.generated.md`, or cancel.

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
