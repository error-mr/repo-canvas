import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AdaptiveQuestion,
  CodePatternFinding,
  ProjectMetadata,
  ReadmeStylePreset,
  RepoStudy,
  StylePitch,
  Theme
} from './types.js';

interface ScannedSourceFile {
  file: string;
  content: string;
  lines: number;
  externalImports: string[];
  relativeImports: string[];
  nodeImports: string[];
}

const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|py|go|rs)$/i;

async function collectRepoFiles(root: string): Promise<string[]> {
  const results: string[] = [];
  const rootFiles = ['server.ts', 'server.js', 'index.ts', 'index.js', 'main.py', 'app.py', 'main.go'];
  for (const name of rootFiles) {
    try {
      await fs.access(path.join(root, name));
      results.push(name);
    } catch { /* ignore */ }
  }

  for (const dir of ['src', 'server', 'app', 'lib', 'test', 'tests']) {
    const full = path.join(root, dir);
    try {
      const entries = await fs.readdir(full, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && SOURCE_EXT.test(entry.name)) {
          results.push(`${dir}/${entry.name}`);
        } else if (entry.isDirectory() && !entry.name.startsWith('.')) {
          const sub = await fs.readdir(path.join(full, entry.name), { withFileTypes: true });
          for (const item of sub) {
            if (item.isFile() && SOURCE_EXT.test(item.name)) {
              results.push(`${dir}/${entry.name}/${item.name}`);
            }
          }
        }
      }
    } catch { /* dir missing */ }
  }

  if (!results.includes('public/index.html')) {
    try {
      await fs.access(path.join(root, 'public/index.html'));
      results.push('public/index.html');
    } catch { /* ignore */ }
  }

  return Array.from(new Set(results)).slice(0, 50);
}

function parseImports(content: string): { external: string[]; relative: string[]; nodeBuiltins: string[] } {
  const external: string[] = [];
  const relative: string[] = [];
  const nodeBuiltins: string[] = [];

  const regex = /(?:from|import)\s+['"]([^'"]+)['"]/g;
  for (const match of content.matchAll(regex)) {
    const spec = match[1];
    if (spec.startsWith('.')) {
      relative.push(spec);
    } else if (spec.startsWith('node:')) {
      nodeBuiltins.push(spec);
    } else {
      external.push(spec);
    }
  }
  return { external, relative, nodeBuiltins };
}

function inferCustomPurpose(file: string, content: string): string {
  const lower = file.toLowerCase();
  if (lower.includes('zip')) return 'Builds binary ZIP archives from scratch without external compression packages';
  if (lower.includes('chrome') || lower.includes('extension')) return 'Assembles a downloadable browser extension bundle dynamically in code';
  if (lower.includes('urlsafety') || lower.includes('ssrf')) return 'Enforces SSRF/private-IP blocking and passive HTTP/TLS checks';
  if (lower.includes('codeanalyz')) return 'Runs local intent-aware security rules and patch generation without an API key';
  if (lower.includes('scamanalyz')) return 'Scores phishing/OTP/KYC lure patterns locally in real time';
  if (lower.includes('sitereport')) return 'Generates plain-English header risk findings and copyable server fixes';
  if (lower.includes('humaniz')) return 'Strips AI-writing clichés using custom Markdown-safe rewrite rules';
  if (lower.includes('assets')) return 'Synthesizes custom SVG logos and animated terminal walkthroughs in pure code';
  if (lower.includes('study')) return 'Studies source patterns, zero-dep modules, and creative engineering signals';
  if (lower.includes('docs')) return 'Builds clickable Mermaid graphs and verifies README links/completeness';
  if (lower.includes('generator')) return 'Composes structured GFM documentation, tables, and badges';
  if (lower.includes('server')) return 'Serves HTTP APIs and workspace UI with minimal dependencies';
  const exp = content.match(/export\s+(?:async\s+)?(?:function|class|const)\s+([A-Za-z0-9_]+)/);
  return exp ? `Custom module centered on ${exp[1]}` : 'Self-contained project module';
}

export async function studyRepositoryCode(
  root: string,
  metadata: ProjectMetadata
): Promise<RepoStudy> {
  const filePaths = await collectRepoFiles(root);
  const files: ScannedSourceFile[] = [];

  await Promise.all(
    filePaths.map(async (file) => {
      try {
        const content = await fs.readFile(path.join(root, file), 'utf8');
        const lines = content.split(/\r?\n/).length;
        const { external, relative, nodeBuiltins } = parseImports(content);
        files.push({
          file,
          content,
          lines,
          externalImports: external,
          relativeImports: relative,
          nodeImports: nodeBuiltins
        });
      } catch { /* ignore unreadable */ }
    })
  );

  const nonTestFiles = files.filter((f) => !/\.test\.|^tests?\//i.test(f.file) && !f.file.endsWith('.html'));
  const testFiles = files.filter((f) => /\.test\.|^tests?\//i.test(f.file));

  // 1. Spot zero-dependency / built-from-scratch modules
  const zeroDepModules = nonTestFiles
    .filter((f) => {
      const base = path.posix.basename(f.file).toLowerCase();
      if (base === 'types.ts' || base === 'main.tsx' || base === 'vite.config.ts') return false;
      return f.externalImports.length === 0 && f.lines >= 35;
    })
    .sort((a, b) => b.lines - a.lines)
    .slice(0, 6)
    .map((f) => ({
      file: f.file,
      reason: inferCustomPurpose(f.file, f.content),
      lines: f.lines
    }));

  const patterns: CodePatternFinding[] = [];

  // Custom engines & algorithms
  for (const mod of zeroDepModules.slice(0, 3)) {
    patterns.push({
      category: 'custom-engine',
      title: `Zero-dependency ${path.posix.basename(mod.file)}`,
      file: mod.file,
      evidence: `${mod.lines} lines with zero external npm imports`,
      whyUnique: mod.reason,
      zeroDependency: true
    });
  }

  // Security & guardrail patterns
  const securityMatches: Array<{ file: string; hits: string[] }> = [];
  for (const f of nonTestFiles) {
    const hits: string[] = [];
    if (/cors|ALLOWED_ORIGIN|Access-Control/i.test(f.content)) hits.push('CORS policy checks');
    if (/ssrf|isPrivate|127\.0\.0\.1|169\.254|startsWith\(/i.test(f.content)) hits.push('private-IP/path boundary guard');
    if (/JWT_SECRET|API_KEY|secret|password|sanitize|escapeHtml|safeUrl/i.test(f.content)) hits.push('secret/XSS sanitization');
    if (/Strict-Transport-Security|Content-Security-Policy|X-Frame-Options/i.test(f.content)) hits.push('HTTP/TLS header audit');
    if (/Allow Fix|Turbo|autoPatch|loophole|scam|phishing/i.test(f.content)) hits.push('live security patching / scam screening');
    if (hits.length) securityMatches.push({ file: f.file, hits: Array.from(new Set(hits)) });
  }
  if (securityMatches.length) {
    const topSec = securityMatches.sort((a, b) => b.hits.length - a.hits.length)[0];
    patterns.push({
      category: 'security',
      title: 'Built-in security guardrails',
      file: topSec.file,
      evidence: topSec.hits.slice(0, 3).join(', '),
      whyUnique: `Enforces safety directly in code (${securityMatches.length} module${securityMatches.length === 1 ? '' : 's'} with active checks)`
    });
  }

  // UI screens, animations & interaction flows
  const uiFiles = files.filter((f) => /components\/|\.html$|\.css$/i.test(f.file));
  const animatedUi = files.filter((f) => /@keyframes|IntersectionObserver|motion|requestAnimationFrame|3D|Laptop3D|Turbo/i.test(f.content));
  if (uiFiles.length || animatedUi.length) {
    const showcaseFile = animatedUi[0]?.file ?? uiFiles[0]?.file ?? 'public/index.html';
    const panes = uiFiles
      .map((u) => path.posix.basename(u.file).replace(/\.(tsx|jsx|html)$/, ''))
      .filter((n) => /Pane|Screen|Workspace|index/i.test(n))
      .slice(0, 4);
    patterns.push({
      category: 'ui-flow',
      title: animatedUi.length ? 'Animated interactive workspace' : 'Multi-pane UI architecture',
      file: showcaseFile,
      evidence: panes.length ? `Views: ${panes.join(', ')}` : `${uiFiles.length} UI modules detected`,
      whyUnique: animatedUi.length
        ? 'Uses custom animations, transitions, or visual previews instead of static forms'
        : 'Separates domain workflows into focused interactive panes'
    });
  }

  // CLI commands, flags & ergonomics
  const cliFiles = nonTestFiles.filter((f) => /commander|clack|program\.option|--watch|powershell/i.test(f.content));
  if (cliFiles.length) {
    const cliFile = cliFiles[0];
    const flags = Array.from(cliFile.content.matchAll(/--([a-z0-9-]+)/gi)).map((m) => `--${m[1]}`);
    patterns.push({
      category: 'cli-ergonomics',
      title: 'Interactive CLI & developer workflow',
      file: cliFile.file,
      evidence: Array.from(new Set(flags)).slice(0, 5).join(', ') || 'Interactive terminal prompts',
      whyUnique: 'Combines interactive terminal prompts with scriptable flags and cross-OS install snippets'
    });
  }

  // Naming & test conventions
  const usesNodeTest = testFiles.some((t) => /node:test/.test(t.content));
  const testSummary = testFiles.length
    ? `${testFiles.length} test file${testFiles.length === 1 ? '' : 's'} (${usesNodeTest ? 'native node:test runner' : 'automated test suite'})`
    : 'No automated test files detected yet';
  if (testFiles.length) {
    patterns.push({
      category: 'testing-style',
      title: usesNodeTest ? 'Zero-dependency node:test suite' : 'Modular test coverage',
      file: testFiles[0].file,
      evidence: testSummary,
      whyUnique: usesNodeTest
        ? 'Verifies core modules with Node’s built-in test runner instead of heavy external runners'
        : 'Covers critical engine and validation behavior with automated tests',
      zeroDependency: usesNodeTest
    });
  }

  // Topic inference
  const allCorpus = `${metadata.title} ${metadata.description} ${files.map((f) => f.file).join(' ')} ${nonTestFiles.slice(0, 12).map((f) => f.content.slice(0, 800)).join(' ')}`.toLowerCase();
  const isSecurity = /loophole|scam|ssrf|firewall|tls|hsts|vulnerability|security|phishing|patch/.test(allCorpus);
  const isCli = /commander|@clack\/prompts|bin:|cli|terminal wizard/.test(allCorpus);
  const isAgent = /opencode|antigravity|ollama|codex|claude|gemini|agent/.test(allCorpus);
  const isWeb = uiFiles.length >= 2 || /react|vite|express|node:http/.test(allCorpus);

  let topic = 'Developer Software Project';
  let topicSummary = `A ${metadata.language} codebase structured into ${nonTestFiles.length} source modules.`;
  if (isSecurity && isWeb) {
    topic = 'Security Workbench & Live Guardrail App';
    topicSummary = 'Combines real-time code/config auditing, passive site/scam checks, and interactive diff patching in one workbench.';
  } else if (isCli && isAgent) {
    topic = 'Zero-Key CLI & Coding Agent Studio';
    topicSummary = 'Pairs an interactive terminal workflow and synced Web UI with local/free coding agents and custom documentation generators.';
  } else if (isSecurity) {
    topic = 'Security Analysis & Defense Tool';
    topicSummary = 'Focuses on catching risky defaults, unsafe URLs/headers, and secret exposure before deployment.';
  } else if (isCli) {
    topic = 'Interactive CLI Developer Tool';
    topicSummary = 'Automates developer workflows with terminal prompts, flags, and scriptable local tooling.';
  } else if (isWeb) {
    topic = 'Interactive Web Application';
    topicSummary = 'Delivers a modular frontend and backend workspace built for live user interaction.';
  }

  // Unconventional / lean dependency signals
  const unconventionalChoices: string[] = [];
  const deps = metadata.dependencies ?? [];
  if (zeroDepModules.length >= 2) {
    unconventionalChoices.push(
      `Writes ${zeroDepModules.length} core modules from scratch (${zeroDepModules.slice(0, 3).map((m) => path.posix.basename(m.file)).join(', ')}) with zero npm runtime dependencies`
    );
  }
  if (!deps.includes('express') && nonTestFiles.some((f) => /node:http/.test(f.content))) {
    unconventionalChoices.push('Uses Node’s built-in node:http server instead of Express or Fastify');
  }
  if (usesNodeTest) {
    unconventionalChoices.push('Uses built-in node:test and node:assert instead of Jest or Vitest');
  }
  if (files.some((f) => /zipBuilder|crc32/i.test(f.content)) && !deps.includes('jszip')) {
    unconventionalChoices.push('Builds ZIP archives directly in pure TypeScript without jszip');
  }
  if (files.some((f) => /@keyframes/i.test(f.content)) && files.some((f) => /\.svg/i.test(f.content))) {
    unconventionalChoices.push('Generates animated vector SVG walkthroughs without headless browser video rendering');
  }
  if (isAgent && !deps.includes('openai') && !deps.includes('@anthropic-ai/sdk')) {
    unconventionalChoices.push('Syncs with local/free coding agents without requiring paid API keys or vendor SDKs');
  }
  if (!unconventionalChoices.length) {
    unconventionalChoices.push(`Keeps runtime dependencies lean (${deps.length} total package${deps.length === 1 ? '' : 's'})`);
  }

  // Creativity traits & score
  const creativityTraits: string[] = [];
  if (zeroDepModules.length) creativityTraits.push(`${zeroDepModules.length} built-from-scratch module(s) with 0 external deps`);
  if (securityMatches.length) creativityTraits.push(`Active code/network guardrails in ${securityMatches.length} file(s)`);
  if (animatedUi.length) creativityTraits.push('Custom visual/motion UX flows & live previews');
  if (cliFiles.length && isWeb) creativityTraits.push('Dual CLI + interactive Web Studio workflow');
  if (isSecurity && isAgent) creativityTraits.push('Bridges local code security with AI coding agent auditing');
  if (!creativityTraits.length) creativityTraits.push(`Clean ${metadata.language} modular architecture (${nonTestFiles.length} modules)`);

  const rawScore = 52 +
    Math.min(20, zeroDepModules.length * 5) +
    Math.min(12, patterns.length * 3) +
    Math.min(10, unconventionalChoices.length * 4) +
    (testFiles.length ? 6 : 0);
  const creativityScore = Math.min(98, rawScore);

  // Style pitches ranked by code traits
  const pitches: StylePitch[] = ([
    {
      id: 'Dark-mode Interactive Showcase',
      label: 'Dark-mode Interactive Showcase with diffs',
      reason: isSecurity || animatedUi.length
        ? `Matches your ${isSecurity ? 'security rules + diff patching' : 'interactive UI screens'} and puts live visuals & before/after examples first.`
        : 'Leads with animated terminal visuals, clickable architecture, and concrete code examples.',
      previewSummary: 'Centered dark-theme hero -> live visual/SVG demo -> Why It Exists -> Clickable Mermaid -> Quick Start + collapsible walkthroughs',
      recommendedTheme: 'Visual Hero',
      score: (isSecurity ? 30 : 12) + (animatedUi.length ? 20 : 8) + (zeroDepModules.length >= 2 ? 12 : 4)
    },
    {
      id: 'Engineering Deep Dive',
      label: 'Engineering Deep Dive (Under the Hood first)',
      reason: zeroDepModules.length >= 2
        ? `Highlights your ${zeroDepModules.length} custom zero-dependency engines and architectural trade-offs right up front.`
        : 'Spotlights module boundaries, design trade-offs, and internal architecture.',
      previewSummary: 'Hero -> Design Decisions -> Under the Hood custom modules -> What Makes This Different -> Quick Start',
      recommendedTheme: 'Comprehensive Docs',
      score: zeroDepModules.length * 9 + (cliFiles.length ? 10 : 4)
    },
    {
      id: 'Visual Hero',
      label: 'Visual Hero Showcase',
      reason: 'Balanced open-source layout with logo, Badges, Creator Thoughts, Clickable Architecture, and Animated Demo.',
      previewSummary: 'Centered logo + badges -> Why I Built This -> Clickable Mermaid -> Install & PowerShell -> Demo & Comparison',
      recommendedTheme: 'Visual Hero',
      score: 28 + (cliFiles.length ? 14 : 6)
    },
    {
      id: 'Minimalist Hacker Card',
      label: 'Minimalist Hacker Card',
      reason: 'Short, no-fluff technical card for developers who just want commands, architecture links, and key caveats.',
      previewSummary: 'Compact header -> 1-paragraph pitch -> Quick Start -> Architecture links -> What Makes This Different',
      recommendedTheme: 'Minimalist',
      score: nonTestFiles.length <= 6 ? 34 : 16
    },
    {
      id: 'Comprehensive Docs',
      label: 'Comprehensive Docs & Operations Reference',
      reason: 'Best when scripts, environment variables, CI/CD workflows, and multi-module onboarding matter most.',
      previewSummary: 'Table of Contents -> Motivation -> Clickable Mermaid -> Scripts -> Env/Docker/CI -> Under the Hood -> Audit',
      recommendedTheme: 'Comprehensive Docs',
      score: 18 + (metadata.ciWorkflows.length + metadata.dockerfiles.length) * 8 + Object.keys(metadata.scripts).length * 2
    }
  ] satisfies StylePitch[]).sort((a, b) => b.score - a.score);

  return {
    topic,
    topicSummary,
    creativityScore,
    creativityTraits,
    zeroDepModules,
    unconventionalChoices,
    patterns,
    recommendedStyle: pitches[0].id,
    recommendedVoice: 'Direct builder voice',
    stylePitches: pitches,
    testSummary
  };
}

export function buildMetadataStudy(metadata: ProjectMetadata): RepoStudy {
  const mods = metadata.modules ?? [];
  const patterns: CodePatternFinding[] = mods.slice(0, 3).map((m) => ({
    category: 'custom-engine',
    title: m.label,
    file: m.file,
    evidence: m.role,
    whyUnique: `Part of the ${metadata.language} module architecture`
  }));

  return {
    topic: `${metadata.language} Repository`,
    topicSummary: metadata.description || `A ${metadata.language} repository synced from GitHub.`,
    creativityScore: 68,
    creativityTraits: [
      `${mods.length} source module(s) mapped`,
      `${metadata.dependencies.length} package dependencies`
    ],
    zeroDepModules: [],
    unconventionalChoices: [`Uses ${metadata.packageManager} with ${metadata.dependencies.length} listed packages`],
    patterns,
    recommendedStyle: 'Visual Hero',
    recommendedVoice: 'Direct builder voice',
    stylePitches: [
      {
        id: 'Visual Hero',
        label: 'Visual Hero Showcase',
        reason: 'Centered header, badges, clickable Mermaid graph, and animated terminal demo.',
        previewSummary: 'Logo + badges -> Why I Built This -> Clickable Mermaid -> Quick Start',
        recommendedTheme: 'Visual Hero',
        score: 80
      },
      {
        id: 'Dark-mode Interactive Showcase',
        label: 'Dark-mode Interactive Showcase with diffs',
        reason: 'Leads with animated walkthroughs, interactive diffs, and Under the Hood links.',
        previewSummary: 'Hero -> Demo -> Why It Exists -> Clickable Mermaid -> Quick Start',
        recommendedTheme: 'Visual Hero',
        score: 76
      }
    ],
    testSummary: 'Remote scan (tests inspected locally when cloned)'
  };
}

export function buildAdaptiveStudyQuestions(
  metadata: ProjectMetadata,
  study?: RepoStudy
): AdaptiveQuestion[] {
  const topStyle = study?.stylePitches[0];
  const zeroDepNames = study?.zeroDepModules.map((m) => path.posix.basename(m.file)) ?? [];
  const secPattern = study?.patterns.find((p) => p.category === 'security');
  const uiPattern = study?.patterns.find((p) => p.category === 'ui-flow');
  const cliPattern = study?.patterns.find((p) => p.category === 'cli-ergonomics');

  const highlightChoices: Array<{ value: string; label: string; hint?: string }> = [];
  if (secPattern && /aim|turbo|patch|loophole/i.test(secPattern.evidence + metadata.description)) {
    highlightChoices.push({
      value: 'Intent-based Aim checking plus Turbo auto-patching',
      label: 'Intent-based Aim checking + Turbo auto-patching',
      hint: 'Lead with live intent checks and diff auto-fixes'
    });
  }
  if (zeroDepNames.length) {
    highlightChoices.push({
      value: `Zero-dependency custom modules (${zeroDepNames.slice(0, 3).join(', ')})`,
      label: `Custom zero-dependency modules (${zeroDepNames.slice(0, 3).join(', ')})`,
      hint: 'Show engineers what you built from scratch'
    });
  }
  if (cliPattern && uiPattern) {
    highlightChoices.push({
      value: 'Dual CLI wizard + synced interactive Web Studio',
      label: 'Dual CLI wizard + synced Web Studio',
      hint: 'Highlight seamless terminal and browser workflows'
    });
  }
  if (secPattern) {
    highlightChoices.push({
      value: `Built-in safety guardrails (${secPattern.evidence})`,
      label: `Built-in safety checks (${secPattern.evidence})`,
      hint: 'Feature real defensive checks in the intro'
    });
  }
  highlightChoices.push({
    value: metadata.tagline || `Core workflow of ${metadata.title}`,
    label: 'Keep the detected project tagline as top hook',
    hint: 'Use concise problem-solution framing'
  });

  const comparisonChoices = [
    ...(zeroDepNames.length ? [{ value: 'Built-from-scratch modules with minimal dependencies', label: 'Zero-dep custom modules vs heavy SDKs' }] : []),
    { value: 'Works offline / local-first without paid API keys', label: 'Local-first & zero paid API key requirement' },
    ...(secPattern ? [{ value: `Active safety boundaries (${secPattern.evidence})`, label: 'Built-in security & validation guardrails' }] : []),
    ...(metadata.powershellInstall ? [{ value: 'One-line Windows PowerShell + macOS/Linux commands', label: 'Cross-OS one-liner setup including PowerShell' }] : []),
    { value: 'Clickable Mermaid architecture linked to real files', label: 'Clickable module map linked straight to code' }
  ];

  const moduleOptions = (study?.zeroDepModules.length
    ? study.zeroDepModules.map((m) => ({
        value: m.file,
        label: `${path.posix.basename(m.file)} (${m.lines} lines)`,
        hint: m.reason
      }))
    : (metadata.modules ?? []).slice(0, 5).map((m) => ({
        value: m.file,
        label: m.label,
        hint: m.role
      })));

  return [
    {
      id: 'stylePreset',
      tier: 'core',
      category: 'style',
      question: `I studied your code (${study?.topic ?? metadata.language}) — should we use the "${topStyle?.label ?? 'Visual Hero'}" README style?`,
      codeClue: topStyle?.reason ?? `Matched from ${metadata.modules?.length ?? 0} scanned modules.`,
      clueFile: study?.patterns[0]?.file,
      kind: 'choice',
      options: (study?.stylePitches ?? []).map((p, idx) => ({
        value: p.id,
        label: idx === 0 ? `${p.label} (Recommended)` : p.label,
        hint: p.reason
      })),
      defaultValue: topStyle?.id ?? 'Visual Hero'
    },
    {
      id: 'topHighlight',
      tier: 'core',
      category: 'uniqueness',
      question: 'Which unique idea from your codebase should sit right at the top of the README?',
      codeClue: study?.creativityTraits.join(' · ') || `Detected ${metadata.language} modules and scripts.`,
      clueFile: study?.zeroDepModules[0]?.file ?? study?.patterns[0]?.file,
      kind: 'choice',
      options: highlightChoices,
      defaultValue: highlightChoices[0].value
    },
    {
      id: 'spotlightModules',
      tier: 'core',
      category: 'under-the-hood',
      question: zeroDepNames.length
        ? `You wrote ${zeroDepNames.length} zero-dependency module(s) from scratch. Which ones should "Under the Hood" spotlight?`
        : 'Which core source modules should "Under the Hood" link and explain?',
      codeClue: zeroDepNames.length
        ? `Zero external imports found in: ${zeroDepNames.join(', ')}`
        : `Mapped ${(metadata.modules ?? []).length} modules across ${metadata.language}.`,
      clueFile: moduleOptions[0]?.value,
      kind: 'multi',
      options: moduleOptions,
      defaultValue: moduleOptions.slice(0, 4).map((o) => o.value)
    },
    {
      id: 'customDifferentiators',
      tier: 'core',
      category: 'comparison',
      question: 'Which differentiators should go into the "What Makes This Different" comparison table?',
      codeClue: study?.unconventionalChoices[0] ?? `Lean runtime setup (${metadata.dependencies.length} dependencies).`,
      kind: 'multi',
      options: comparisonChoices,
      defaultValue: comparisonChoices.slice(0, 3).map((o) => o.value)
    },
    {
      id: 'voice',
      tier: 'core',
      category: 'voice',
      question: 'Which writing voice should repo-canvas apply across the prose (with blader/humanizer)?',
      codeClue: 'Humanizer strips hype adjectives and AI filler automatically.',
      kind: 'choice',
      options: [
        { value: 'Direct builder voice', label: 'Direct builder voice with zero hype (Recommended)', hint: 'Plain, honest engineering tone' },
        { value: 'Curious craftsman', label: 'Curious craftsman explaining clever internals', hint: 'Highlights why custom code was written' },
        { value: 'Product demo punchy', label: 'Punchy product demo focused on live workflows', hint: 'Fast, visual-first walkthroughs' },
        { value: 'Strict technical reference', label: 'Strict technical reference with crisp tables', hint: 'Minimal narrative, high scan speed' }
      ],
      defaultValue: 'Direct builder voice'
    },
    // Optional Deep-Dive Questions (6-12)
    {
      id: 'motivation',
      tier: 'deep',
      category: 'workflow',
      question: 'What real problem or frustration pushed you to start building this project?',
      codeClue: `Detected description: "${metadata.description || metadata.title}"`,
      kind: 'text',
      defaultValue: ''
    },
    {
      id: 'keyDecision',
      tier: 'deep',
      category: 'comparison',
      question: 'What intentional engineering trade-off did you make (e.g. zero SDKs, local rules, custom builder)?',
      codeClue: study?.unconventionalChoices.join(' · ') || 'Custom local architecture',
      clueFile: study?.zeroDepModules[0]?.file,
      kind: 'text',
      defaultValue: study?.unconventionalChoices[0] ?? ''
    },
    {
      id: 'explainCustomCode',
      tier: 'deep',
      category: 'under-the-hood',
      question: 'Should "Under the Hood" explicitly explain why custom modules exist instead of heavy libraries?',
      codeClue: zeroDepNames.length
        ? `${zeroDepNames[0]} implements its own logic cleanly without third-party wrappers.`
        : 'Explains custom implementation choices next to clickable GitHub links.',
      clueFile: zeroDepNames[0],
      kind: 'choice',
      options: [
        { value: 'yes', label: 'Yes, explain custom-vs-library reasoning', hint: 'Signals craft and engineering ownership' },
        { value: 'brief', label: 'Keep it brief: file link + 1-line role', hint: 'Compact architecture table' }
      ],
      defaultValue: 'yes'
    },
    {
      id: 'includeRealDiffs',
      tier: 'deep',
      category: 'uniqueness',
      question: 'Should the showcase include concrete before/after diffs or real input/output snippets?',
      codeClue: uiPattern ? `UI/demo pattern spotted in ${uiPattern.file}` : 'Concrete examples boost trust fast.',
      clueFile: uiPattern?.file,
      kind: 'choice',
      options: [
        { value: 'yes', label: 'Yes, show concrete diffs / sample I/O', hint: 'Proves behavior in seconds' },
        { value: 'no', label: 'No, stick to quick-start commands and demo SVG', hint: 'Shorter page height' }
      ],
      defaultValue: 'yes'
    },
    {
      id: 'highlightSecurity',
      tier: 'deep',
      category: 'workflow',
      question: secPattern
        ? `Noticeable guardrails found in ${secPattern.file} (${secPattern.evidence}) — call out safety boundaries explicitly?`
        : 'Should the README include a short Responsible Use / Security Boundaries note?',
      codeClue: secPattern ? `${secPattern.file}: ${secPattern.whyUnique}` : 'Documents safe defaults and limits.',
      clueFile: secPattern?.file,
      kind: 'choice',
      options: [
        { value: 'yes', label: 'Yes, highlight security boundaries clearly', hint: 'Great for security & local tools' },
        { value: 'no', label: 'Keep it minimal in caveats only', hint: 'Omit standalone safety callout' }
      ],
      defaultValue: secPattern ? 'yes' : 'no'
    },
    {
      id: 'audienceNote',
      tier: 'deep',
      category: 'uniqueness',
      question: 'Who is the main reader you want this README tailored for?',
      codeClue: `Topic classified as: ${study?.topic ?? 'Developer Tool'}`,
      kind: 'choice',
      options: [
        { value: 'Solo devs & builders', label: 'Solo devs & builders looking for practical tools' },
        { value: 'Security-minded teams', label: 'Security-minded engineers auditing code & workflows' },
        { value: 'Open-source contributors', label: 'Contributors who want clear internals and tests' },
        { value: 'First-time users', label: 'First-time users wanting copy-paste setup in 30 seconds' }
      ],
      defaultValue: secPattern ? 'Security-minded teams' : 'Solo devs & builders'
    },
    {
      id: 'caveats',
      tier: 'deep',
      category: 'workflow',
      question: 'Any honest rough edges, OS quirks, or test notes visitors should know before running it?',
      codeClue: study?.testSummary ?? 'Documents real runtime expectations.',
      kind: 'text',
      defaultValue: ''
    }
  ];
}
