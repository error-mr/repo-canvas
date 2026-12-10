<div align="center">

<img src="./assets/logo.svg" alt="loopHole logo" width="300" />

# loopHole

**Intent-aware live code security + Turbo auto-patching — watch code, firewalls, AI coding agents, websites, and scam messages before you deploy.**

[![Stars](https://img.shields.io/github/stars/error-mr/loopHoles?style=flat-square)](https://github.com/error-mr/loopHoles/stargazers)
[![Forks](https://img.shields.io/github/forks/error-mr/loopHoles?style=flat-square)](https://github.com/error-mr/loopHoles/forks)
[![Issues](https://img.shields.io/github/issues/error-mr/loopHoles?style=flat-square)](https://github.com/error-mr/loopHoles/issues)
[![Top Language](https://img.shields.io/github/languages/top/error-mr/loopHoles?style=flat-square)](https://github.com/error-mr/loopHoles)
[![Node](https://img.shields.io/badge/node-%3E%3D20-16a34a?style=flat-square)](package.json)

[Live Walkthrough](#live-walkthrough) · [What Makes This Different](#what-makes-this-different) · [Under the Hood](#under-the-hood) · [Clickable Architecture](#clickable-architecture) · [Quick Start](#quick-start) · [Feature Walkthrough](#interactive-feature-walkthrough)

</div>

---

Most developers find security mistakes after deploying, when fixing them takes twice as long. `loopHole` checks your code and server configs while you type, compares them against the plain-English **Aim** you set up front, and patches issues either line by line with **Allow Fix** or automatically in **Turbo** mode with one-click undo.

> **Core focus:** Intent-based **Aim** checking paired with **Turbo** auto-patching — plus AI agent diff checks, a browser-built Chrome extension, passive HTTP/TLS website auditing, and WhatsApp/SMS scam screening in one local workbench.

## Live Walkthrough

![loopHole animated terminal walkthrough](./assets/demo.svg)

Watch the full flow from launch to automatic code patching and real-website passive auditing ([download MP4](docs/screenshots/loophole-demo.mp4)):

![loopHole Live Interactive Walkthrough](docs/screenshots/loophole-demo.gif)

## What Makes This Different

| Area | Typical Security Linters | loopHole |
| --- | --- | --- |
| **Intent vs pattern** | Fires generic regex alerts with zero context about your endpoint | Compares edits directly against your stated **Aim** while you type |
| **Fixing mistakes** | Stops at warnings and leaves you hunting docs | Offers **Allow Fix** previews and **Turbo** auto-patching with one-click undo |
| **Custom internals** | Pulls heavy compression and browser SDKs | Builds ZIP packaging, rule checks, and extension bundles in pure zero-dep TypeScript |
| **API key requirement** | Blocks local use behind mandatory cloud keys | Runs local code rules, Site Check, Scam Shield, and ZIP export with **zero API keys** |
| **Safety boundaries** | Often trusts user URLs blindly on backend routes | Enforces private-IP / loopback SSRF blocks in `server/urlSafety.ts` by default |

## Design Decisions & Trade-offs

Security checks usually show up too late—as noisy CI failures after code is already written, or after a leaked token or wildcard CORS header hits production.

- **Local engines first, optional AI second:** Rule-based code analysis, scam heuristics, passive header scoring, and Chrome extension bundling run locally without paid credentials. `GEMINI_API_KEY` is strictly optional for **AI Deep Check**, **AI Smart Fix**, and chat screenshot OCR.
- **Built from scratch where dependencies bloat the app:** Instead of bundling external ZIP or linter frameworks into the client, `src/engine/` writes binary CRC32 ZIP archives (`zipBuilder.ts`), extension generation (`chromeExtensionBundle.ts`), and analyzers directly in TypeScript.
- **Passive-only external checks:** **Site Check** only inspects public HTTP response headers and TLS state while blocking private, loopback, and metadata IP ranges on the server.

## Under the Hood

Built-from-scratch modules keep `loopHole` fast, auditable, and light on runtime dependencies (19 listed packages). Click any module below to read its source on GitHub:

| Module | Footprint | Why it is written from scratch |
| --- | --- | --- |
| [`server/urlSafety.ts`](https://github.com/error-mr/loopHoles/blob/main/server/urlSafety.ts) | 354 lines · 0 external npm deps | Enforces SSRF/private-IP blocking and passive HTTP/TLS checks |
| [`src/engine/scamAnalyzer.ts`](https://github.com/error-mr/loopHoles/blob/main/src/engine/scamAnalyzer.ts) | 195 lines · 0 external npm deps | Scores phishing/OTP/KYC lure patterns locally in real time |
| [`src/engine/chromeExtensionBundle.ts`](https://github.com/error-mr/loopHoles/blob/main/src/engine/chromeExtensionBundle.ts) | 155 lines · 0 external npm deps | Assembles a downloadable browser extension bundle dynamically in code |
| [`src/engine/zipBuilder.ts`](https://github.com/error-mr/loopHoles/blob/main/src/engine/zipBuilder.ts) | 99 lines · 0 external npm deps | Builds binary ZIP archives from scratch without external compression packages |
| [`src/components/TerminalOutput.tsx`](https://github.com/error-mr/loopHoles/blob/main/src/components/TerminalOutput.tsx) | 38 lines · 0 external npm deps | Custom module centered on TerminalOutput |
| [`src/engine/siteReport.ts`](https://github.com/error-mr/loopHoles/blob/main/src/engine/siteReport.ts) | 36 lines · 0 external npm deps | Generates plain-English header risk findings and copyable server fixes |

## Clickable Architecture

Click any node below on GitHub to jump directly to its source file:

```mermaid
flowchart TB
  server_ts["server.ts\nHTTP server & API entrypoint"]
  src_App_tsx["App.tsx\nRoot application workspace"]
  src_components_AgentsPane_tsx["AgentsPane.tsx\nUI component (AgentsPane)"]
  src_components_LaunchScreen_tsx["LaunchScreen.tsx\nUI component (LaunchScreen)"]
  src_components_ScamShieldPane_tsx["ScamShieldPane.tsx\nUI component (ScamShieldPane)"]
  src_components_TerminalOutput_tsx["TerminalOutput.tsx\nUI component (TerminalOutput)"]
  src_components_MainWorkspace_tsx["MainWorkspace.tsx\nUI component (MainWorkspace)"]
  src_components_Wordmark_tsx["Wordmark.tsx\nUI component (Wordmark)"]
  src_engine_chromeExtensionBundle_ts["chromeExtensionBundle.ts\nExports AgentMeta, AGENT_PROFILES, createChromeExten"]
  src_components_SiteCheckPane_tsx["SiteCheckPane.tsx\nUI component (SiteCheckPane)"]
  src_engine_types_ts["types.ts\nShared TypeScript interfaces"]
  src_components_CodeWatchPane_tsx["CodeWatchPane.tsx\nUI component (CodeWatchPane)"]
  src_App_tsx --> src_components_LaunchScreen_tsx
  src_App_tsx --> src_components_MainWorkspace_tsx
  src_App_tsx --> src_engine_types_ts
  src_components_AgentsPane_tsx --> src_engine_chromeExtensionBundle_ts
  src_components_AgentsPane_tsx --> src_engine_types_ts
  src_components_AgentsPane_tsx --> src_components_TerminalOutput_tsx
  src_components_LaunchScreen_tsx --> src_components_Wordmark_tsx
  src_components_LaunchScreen_tsx --> src_engine_types_ts
  src_components_ScamShieldPane_tsx --> src_engine_types_ts
  src_components_ScamShieldPane_tsx --> src_components_TerminalOutput_tsx
  src_components_TerminalOutput_tsx --> src_engine_types_ts
  src_components_MainWorkspace_tsx --> src_engine_chromeExtensionBundle_ts
  src_components_MainWorkspace_tsx --> src_engine_types_ts
  src_components_MainWorkspace_tsx --> src_components_AgentsPane_tsx
  src_components_MainWorkspace_tsx --> src_components_CodeWatchPane_tsx
  src_components_MainWorkspace_tsx --> src_components_ScamShieldPane_tsx
  src_components_MainWorkspace_tsx --> src_components_SiteCheckPane_tsx
  src_components_MainWorkspace_tsx --> src_components_Wordmark_tsx
  src_engine_chromeExtensionBundle_ts --> src_engine_types_ts
  src_components_SiteCheckPane_tsx --> src_engine_types_ts
  src_components_SiteCheckPane_tsx --> src_components_TerminalOutput_tsx
  src_components_CodeWatchPane_tsx --> src_engine_types_ts
  src_components_CodeWatchPane_tsx --> src_components_TerminalOutput_tsx
  click server_ts "https://github.com/error-mr/loopHoles/blob/main/server.ts" "Open server.ts"
  click src_App_tsx "https://github.com/error-mr/loopHoles/blob/main/src/App.tsx" "Open src/App.tsx"
  click src_components_AgentsPane_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/AgentsPane.tsx" "Open src/components/AgentsPane.tsx"
  click src_components_LaunchScreen_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/LaunchScreen.tsx" "Open src/components/LaunchScreen.tsx"
  click src_components_ScamShieldPane_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/ScamShieldPane.tsx" "Open src/components/ScamShieldPane.tsx"
  click src_components_TerminalOutput_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/TerminalOutput.tsx" "Open src/components/TerminalOutput.tsx"
  click src_components_MainWorkspace_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/MainWorkspace.tsx" "Open src/components/MainWorkspace.tsx"
  click src_components_Wordmark_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/Wordmark.tsx" "Open src/components/Wordmark.tsx"
  click src_engine_chromeExtensionBundle_ts "https://github.com/error-mr/loopHoles/blob/main/src/engine/chromeExtensionBundle.ts" "Open src/engine/chromeExtensionBundle.ts"
  click src_components_SiteCheckPane_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/SiteCheckPane.tsx" "Open src/components/SiteCheckPane.tsx"
  click src_engine_types_ts "https://github.com/error-mr/loopHoles/blob/main/src/engine/types.ts" "Open src/engine/types.ts"
  click src_components_CodeWatchPane_tsx "https://github.com/error-mr/loopHoles/blob/main/src/components/CodeWatchPane.tsx" "Open src/components/CodeWatchPane.tsx"
```

## Quick Start

### Windows (PowerShell)

Paste this single command into **PowerShell** to check for Node.js, clone the repo, install packages, set up `.env`, and start the server:

```powershell
if (!(Get-Command node -ErrorAction SilentlyContinue)) { winget install OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements }; git clone https://github.com/error-mr/loopHoles.git; Set-Location loopHoles; npm install --no-audit --no-fund; if (!(Test-Path .env)) { Copy-Item .env.example .env }; npm run dev
```

Open `http://localhost:3000` in your browser once the server starts.

To run a production build on Windows:

```powershell
npm run build; $env:NODE_ENV="production"; npx tsx server.ts
```

### macOS / Apple (Terminal)

Paste this into **Terminal** (`zsh`) on Apple Silicon or Intel Macs:

```bash
command -v node >/dev/null || brew install node git
git clone https://github.com/error-mr/loopHoles.git && cd loopHoles && npm install --no-audit --no-fund && cp -n .env.example .env 2>/dev/null || true
npm run dev
```

For a production build on macOS:

```bash
npm run build && NODE_ENV=production npx tsx server.ts
```

### Linux (Ubuntu / Debian / Fedora / Arch)

Install Node.js 22 LTS if you don't have it yet, then clone and run:

```bash
# Ubuntu / Debian (skip if Node.js 20+ is already installed)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs git
# Fedora: sudo dnf install -y nodejs git
# Arch:   sudo pacman -S --noconfirm nodejs npm git

git clone https://github.com/error-mr/loopHoles.git && cd loopHoles && npm install --no-audit --no-fund && cp -n .env.example .env 2>/dev/null || true
npm run dev
```

For a production build on Linux:

```bash
npm run build && NODE_ENV=production npx tsx server.ts
```

<details>
<summary>Environment variables (.env.example) for AI Deep Check & Scam OCR</summary>

Local rule-based checks, Site Check, and Chrome extension bundling run with zero API keys. If you want to enable **AI Deep Check**, **AI Smart Fix**, or screenshot OCR in **Scam Shield**, copy `.env.example` to `.env` and add your key:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
```

</details>

## Interactive Feature Walkthrough

Click any section below to open the screenshot, see what `loopHole` checks, and compare the before/after output.

### 1. Launch and Setup

Opening the app brings up a minimal dark launch screen. Clicking **Launch** opens the laptop preview and asks for permission to start Live Watch, then runs the setup checklist (**Core Engine**, **Language Auto-Detect**, and **Firewall Guard**) from `0%` to `100%`.

![loopHole Launch Screen](docs/screenshots/01-launch-screen.png)

<details>
<summary>Open setup checklist screenshot (0% to 100% progress ring)</summary>

<br />

![Setup Progress Ring and Checklist](docs/screenshots/03-setup-progress.png)

</details>

---

### 2. Live Code, Firewall, and Container Watch

Pick a stack (**Web App & API**, **Firewall & Nginx**, **Docker & K8s**, or **Secrets & Env**) and write a short **Aim** describing what the file is supposed to do. As you type, `loopHole` flags issues line by line and streams live checks in the terminal. Click **Allow Fix** to patch one issue at a time, or flip **Turbo: ON** to patch safe mistakes automatically with one-click undo.

<details>
<summary>Open live Code Watch screenshot + inspect before/after patch diff</summary>

<br />

![Code Watch Detecting Loopholes](docs/screenshots/04-code-watch-alert.png)

**Sample patch applied when clicking Allow Fix:**

```diff
- app.use(cors({ origin: '*' }));
+ app.use(cors({ origin: process.env.ALLOWED_ORIGIN || 'https://app.example.com', credentials: true }));

- const JWT_SECRET = "hardcoded-dev-secret-991";
+ const JWT_SECRET = process.env.JWT_SECRET ?? '';

- const user = await db.query(`SELECT * FROM users WHERE email = '${email}'`);
+ const user = await db.query('SELECT * FROM users WHERE email = $1', [email]);
```

![Protected Workspace State](docs/screenshots/05-protected-state.png)

</details>

---

### 3. AI Coding Agents and Chrome Extension

If you code with **Claude Code**, **Codex**, **OpenCode**, or **Antigravity**, switch to **AI Agents** to copy a watch command, inspect AI-generated diffs before committing, or download `loophole-chrome-extension.zip` to check authorized web pages directly inside Chrome.

<details>
<summary>Open AI Agents & Chrome Extension screenshot + unpacked install steps</summary>

<br />

![AI Agents and Chrome Extension Mode](docs/screenshots/06-ai-agents-extension.png)

1. Click **Chrome Extension** in the **AI Agents** tab and unzip `loophole-chrome-extension.zip`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked**, select the unzipped folder, and click **Scan Current Page** on any authorized site.

</details>

---

### 4. Real Website Safety Checker (`Site Check`)

Enter any public URL in **Site Check** to passively inspect HTTPS, HSTS, `Content-Security-Policy`, clickjacking headers, `Referrer-Policy`, cookies, CORS, and exposed server version headers. Every finding explains the real-world risk in plain English, gives a copyable server fix, and exports a Markdown **Owner Report**.

<details>
<summary>Open real-website check screenshots (example.com, httpbin.org, neverssl.com)</summary>

<br />

**example.com** (HTTPS enabled, missing HSTS / CSP / X-Frame-Options):

![Website Safety Check on example.com](docs/screenshots/07-site-check.png)

**httpbin.org** (HTTPS enabled, missing HSTS / CSP / Referrer-Policy + wildcard CORS):

![Passive Audit on httpbin.org](docs/screenshots/09-site-check-httpbin.png)

**neverssl.com** (Critical unencrypted HTTP + missing security headers):

![Passive Audit on neverssl.com](docs/screenshots/10-site-check-neverssl.png)

</details>

---

### 5. WhatsApp and SMS Scam Shield

Paste a suspicious message or upload a chat screenshot in **Scam Shield** to check for urgency traps, OTP/KYC bait, spoofed brand names, and suspicious links. You can download a timestamped **Cyber-Crime Evidence** summary containing extracted URLs, phone numbers, and warning flags.

<details>
<summary>Open Scam Shield screenshot + inspect sample evidence output</summary>

<br />

![WhatsApp and SMS Scam Shield](docs/screenshots/08-scam-shield.png)

**Example exported evidence indicators:**
- **Verdict:** Fake / Scam Message Detected (99% risk)
- **Extracted URL:** `http://hdfc-kyc-verify-now.xyz/login`
- **Signals:** Artificial urgency, OTP/KYC bait, brand impersonation, unencrypted HTTP on disposable `.xyz` domain

</details>

## Project Structure

```text
├── bun.lock
├── docs/
│   └── screenshots/
│       ├── 01-launch-screen.png
│       ├── 03-setup-progress.png
│       ├── 04-code-watch-alert.png
│       ├── 05-protected-state.png
│       ├── 06-ai-agents-extension.png
│       ├── 07-site-check.png
│       ├── 08-scam-shield.png
│       ├── 09-site-check-httpbin.png
│       ├── 10-site-check-neverssl.png
│       ├── loophole-demo.gif
│       └── loophole-demo.mp4
├── index.html
├── metadata.json
├── package.json
├── public/
│   └── assets/
│       └── aistudio/
│           ├── image_723c932a_ac1c73e7.jpg
│           ├── image_906b5294__1__6edb1017.jpg
│           ├── image_a0bc5665__1__54721b75.jpg
│           ├── image_ba355125_6948cbae.jpg
│           ├── image_d8f76831_8d51020c.jpg
│           └── image_e72e850a_95c51f70.jpg
├── README.md
├── server/
│   ├── urlSafety.test.ts
│   └── urlSafety.ts
├── server.ts
├── src/
│   ├── App.tsx
│   ├── components/
│   │   ├── AgentsPane.tsx
│   │   ├── BottomAlertBanner.tsx
│   │   ├── CodeWatchPane.tsx
│   │   ├── Laptop3D.tsx
│   │   ├── LaunchScreen.tsx
│   │   ├── MainWorkspace.tsx
│   │   ├── ScamShieldPane.tsx
│   │   ├── SetupScreen.tsx
│   │   ├── SiteCheckPane.tsx
│   │   ├── TerminalOutput.tsx
│   │   ├── WindowShell.tsx
│   │   └── Wordmark.tsx
│   ├── engine/
│   │   ├── chromeExtensionBundle.ts
│   │   ├── codeAnalyzer.ts
│   │   ├── engine.test.ts
│   │   ├── scamAnalyzer.ts
│   │   ├── siteReport.ts
│   │   ├── types.ts
│   │   └── zipBuilder.ts
│   ├── index.css
│   └── main.tsx
├── tsconfig.json
└── vite.config.ts
```

## Tests and Type Checking

```bash
# Run unit tests for code rules, scam detection, ZIP bundling, and SSRF protection
npx tsx --test src/engine/engine.test.ts server/urlSafety.test.ts

# Check TypeScript types
npm run lint

# Build the production bundle
npm run build
```

## More Projects by @error-mr

- [**repo-canvas**](https://github.com/error-mr/repo-canvas) — Zero-API-key README studio and CLI with `blader/humanizer`, code-study interview engine, clickable Mermaid architecture diagrams, and animated SVG terminal walkthroughs.

## Responsible Use

`loopHole` only performs passive HTTP response and header checks on public URLs and blocks private or local network ranges by default. Only audit websites and applications you own or have permission to test.

---

*Built and documented with [`repo-canvas`](https://github.com/error-mr/repo-canvas).*
