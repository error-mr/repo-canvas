#!/usr/bin/env node

import { watch } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { Command } from 'commander';
import * as clack from '@clack/prompts';
import { generateAutoLogoSvg, generateDemoSvg } from './assets.js';
import { buildAgentPrompt, delegateREADME, prepareHandoff, probeAgents } from './ai.js';
import {
  checkReadmeCompleteness,
  generateChangelog,
  generateContributing,
  generateGitHubActionWorkflow
} from './docs.js';
import { generateREADMEWithReport } from './generator.js';
import { humanizeMarkdown } from './humanizer.js';
import { writeGeneratedReadme } from './output.js';
import { loadRepoProfile, PROFILE_FILENAME, saveRepoProfile } from './profile.js';
import { collectWizardAnswers } from './prompts.js';
import { scanRepository } from './scanner.js';
import type { AgentId, HandoffIde, PromptAnswers } from './types.js';

const VALID_AGENTS: AgentId[] = [
  'opencode',
  'antigravity',
  'gemini',
  'aider',
  'goose',
  'claude',
  'codex',
  'gh copilot',
  'ollama',
  'offline'
];

const VALID_IDES: HandoffIde[] = ['antigravity', 'cursor', 'vscode-copilot', 'windsurf'];

const program = new Command();

async function writeSupportAssets(
  root: string,
  answers: PromptAnswers,
  metadata: Awaited<ReturnType<typeof scanRepository>>,
  options: { docs?: boolean; demoSvg?: boolean; autoLogo?: boolean }
): Promise<string[]> {
  const written: string[] = [];

  if (options.autoLogo || answers.autoLogo) {
    await fs.mkdir(path.join(root, 'assets'), { recursive: true });
    const logoFile = path.join(root, 'assets', 'logo.svg');
    await fs.writeFile(logoFile, generateAutoLogoSvg(metadata), 'utf8');
    written.push('assets/logo.svg');
  }

  if (options.demoSvg || answers.demoSvg) {
    await fs.mkdir(path.join(root, 'assets'), { recursive: true });
    const demoFile = path.join(root, 'assets', 'demo.svg');
    await fs.writeFile(demoFile, generateDemoSvg(metadata), 'utf8');
    written.push('assets/demo.svg');
  }

  if (options.docs) {
    await fs.writeFile(path.join(root, 'CONTRIBUTING.md'), generateContributing(metadata), 'utf8');
    await fs.writeFile(path.join(root, 'CHANGELOG.md'), generateChangelog(metadata), 'utf8');
    await fs.mkdir(path.join(root, '.github', 'workflows'), { recursive: true });
    await fs.writeFile(
      path.join(root, '.github', 'workflows', 'repo-canvas.yml'),
      generateGitHubActionWorkflow(metadata),
      'utf8'
    );
    written.push('CONTRIBUTING.md', 'CHANGELOG.md', '.github/workflows/repo-canvas.yml');
  }

  return written;
}

program
  .name('repo-canvas')
  .description('Generate human-sounding README files from local repositories and GitHub without API keys')
  .option('-r, --repo <owner/repo>', 'sync simultaneously with a GitHub repository or URL')
  .option('--handoff <ide>', 'handoff to antigravity, cursor, vscode-copilot, or windsurf')
  .option('--agent <name>', 'sync with opencode, antigravity, gemini, aider, goose, claude, codex, gh copilot, or ollama')
  .option('--offline', 'use the local human-tuned template without running a coding agent')
  .option('--no-humanize', 'skip the blader/humanizer prose pass')
  .option('--demo-svg', 'auto-generate an animated terminal demo SVG at assets/demo.svg')
  .option('--auto-logo', 'auto-generate an SVG project logo at assets/logo.svg')
  .option('--docs', 'also generate CONTRIBUTING.md, CHANGELOG.md, and GitHub Action workflow')
  .option('--check', 'run README completeness and relative-link checker')
  .option('--watch', 'watch local files and regenerate README automatically on changes')
  .option('--deep', 'run all 12 deep-dive code-study interview questions in the CLI wizard')
  .option('--use-profile', 'reuse saved .repo-canvas.json answers without re-prompting')
  .option('-o, --output <path>', 'README output path', 'README.md')
  .action(async (options: {
    repo?: string;
    handoff?: string;
    agent?: string;
    offline?: boolean;
    humanize?: boolean;
    demoSvg?: boolean;
    autoLogo?: boolean;
    docs?: boolean;
    check?: boolean;
    watch?: boolean;
    deep?: boolean;
    useProfile?: boolean;
    output: string;
  }) => {
    clack.intro('repo-canvas');
    try {
      const root = process.cwd();
      const [metadata, agents] = await Promise.all([
        scanRepository({ cwd: root, githubRepo: options.repo, includeGitHub: true }),
        probeAgents()
      ]);

      if (options.check && options.offline) {
        const targetFile = path.resolve(options.output);
        const existing = await fs.readFile(targetFile, 'utf8').catch(() => '');
        if (!existing) {
          throw new Error(`No ${path.basename(targetFile)} found to check.`);
        }
        const results = await checkReadmeCompleteness(existing, metadata, root);
        for (const item of results) {
          if (item.status === 'pass') clack.log.success(`${item.label}: ${item.detail}`);
          else clack.log.warn(`${item.label}: ${item.detail}`);
        }
        const warnings = results.filter((r) => r.status === 'warn').length;
        if (warnings > 0) process.exitCode = 1;
        clack.outro(`Checked ${results.length} README rules (${warnings} warning${warnings === 1 ? '' : 's'}).`);
        return;
      }

      const availableAgents = agents.filter((a) => a.available).map((a) => a.id);
      const repoLabel = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : 'not detected';
      const ghSummary = metadata.github
        ? `${metadata.github.stars} stars · branch ${metadata.github.defaultBranch} (${metadata.github.source})`
        : 'local scan only';

      clack.note([
        `Repository: ${repoLabel}`,
        `GitHub sync: ${ghSummary}`,
        `Language: ${metadata.language} (${metadata.packageManager})`,
        `License: ${metadata.license}`,
        `Modules mapped: ${metadata.modules?.length ?? 0}`,
        `Free agents detected: ${availableAgents.length ? availableAgents.join(', ') : 'none on PATH (offline & IDE handoff ready)'}`
      ].join('\n'), 'Detected metadata');

      if (options.handoff) {
        const ide = options.handoff as HandoffIde;
        if (!VALID_IDES.includes(ide)) {
          throw new Error(`Unsupported handoff IDE. Use ${VALID_IDES.join(', ')}.`);
        }
        const defaultAnswers: PromptAnswers = {
          title: metadata.title,
          tagline: metadata.tagline,
          description: metadata.description,
          theme: 'Visual Hero',
          badges: true,
          architectureDiagram: true,
          powershell: true,
          directoryTree: true,
          collapsible: false,
          contributors: true,
          authorRepos: true,
          showcase: true,
          demoSvg: true,
          humanize: options.humanize !== false
        };
        const draft = generateREADMEWithReport({ metadata, answers: defaultAnswers }).markdown;
        const prompt = buildAgentPrompt(metadata, defaultAnswers, draft);
        const file = await prepareHandoff(ide, prompt);
        clack.outro(`IDE handoff prepared for ${ide}: ${path.relative(root, file)}`);
        return;
      }

      const savedProfile = await loadRepoProfile(root);
      let wizard = (options.useProfile && savedProfile)
        ? { answers: savedProfile.answers, selectedAgent: undefined as AgentId | undefined }
        : await collectWizardAnswers(metadata, agents, {
            askAgentChoice: !options.offline && !options.agent,
            deep: options.deep,
            savedProfile
          });
      if (!wizard) { clack.cancel('Operation cancelled.'); return; }

      if (options.humanize === false) wizard.answers.humanize = false;
      if (options.demoSvg) { wizard.answers.showcase = true; wizard.answers.demoSvg = true; }
      if (options.autoLogo) { wizard.answers.autoLogo = true; }

      const report = generateREADMEWithReport({ metadata, answers: wizard.answers });
      let readme = report.markdown;
      let totalHumanizeEdits = report.humanizeChanges.length;

      const requestedAgent = (options.agent ?? wizard.selectedAgent) as AgentId | undefined;
      if (!options.offline && requestedAgent && requestedAgent !== 'offline') {
        if (!VALID_AGENTS.includes(requestedAgent)) {
          throw new Error(`Unsupported agent "${requestedAgent}". Supported: ${VALID_AGENTS.join(', ')}`);
        }
        const prompt = buildAgentPrompt(metadata, wizard.answers, readme);
        try {
          const delegated = await delegateREADME({
            prompt,
            preferredAgent: requestedAgent,
            humanize: wizard.answers.humanize
          });
          if (delegated.trim()) {
            if (wizard.answers.humanize !== false) {
              const h = humanizeMarkdown(delegated);
              readme = h.markdown;
              totalHumanizeEdits += h.changes.length;
            } else {
              readme = delegated.trim();
            }
            clack.log.success(`README synced with ${requestedAgent}`);
          }
        } catch (error) {
          clack.log.warn(`${error instanceof Error ? error.message : String(error)} Using local human-tuned template.`);
        }
      }

      if (wizard.answers.humanize !== false) {
        clack.log.info(`Humanizer pass active (${totalHumanizeEdits} AI-pattern rewrite${totalHumanizeEdits === 1 ? '' : 's'} applied).`);
      }

      const outputPath = path.resolve(options.output);

      let targetWritePath = outputPath;
      if (!options.watch) {
        try {
          await fs.access(outputPath);
          const choice = await clack.select({
            message: `${path.basename(outputPath)} already exists`,
            options: [
              { value: 'overwrite', label: `Overwrite ${path.basename(outputPath)}` },
              { value: 'generated', label: 'Save as README.generated.md' },
              { value: 'cancel', label: 'Cancel' }
            ]
          });
          if (clack.isCancel(choice) || choice === 'cancel') { clack.cancel('Operation cancelled.'); return; }
          if (choice === 'generated') {
            targetWritePath = path.join(path.dirname(outputPath), 'README.generated.md');
          }
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }

      await writeGeneratedReadme(targetWritePath, readme);
      const supportWritten = await writeSupportAssets(root, wizard.answers, metadata, options);
      const repoSlug = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : metadata.title;
      await saveRepoProfile(root, repoSlug, wizard.answers);
      supportWritten.push(PROFILE_FILENAME);

      if (options.check) {
        const checks = await checkReadmeCompleteness(readme, metadata, root);
        for (const c of checks) {
          if (c.status === 'pass') clack.log.success(`${c.label}: ${c.detail}`);
          else clack.log.warn(`${c.label}: ${c.detail}`);
        }
      }

      if (supportWritten.length) {
        clack.log.info(`Generated assets & companion docs: ${supportWritten.join(', ')}`);
      }
      if (metadata.owner && metadata.repo) {
        clack.note(report.githubCommands.join('\n'), 'GitHub PR sync commands');
      }

      if (options.watch) {
        clack.log.info(`Watch mode active. Monitoring ${root} for changes (Ctrl+C to stop)...`);
        let timer: NodeJS.Timeout | undefined;
        const watcher = watch(root, { recursive: true }, (_event, filename) => {
          if (!filename) return;
          if (/^(node_modules|\.git|dist|assets|README)/i.test(filename)) return;
          clearTimeout(timer);
          timer = setTimeout(async () => {
            try {
              const freshMeta = await scanRepository({ cwd: root, githubRepo: options.repo, includeGitHub: false });
              const freshReport = generateREADMEWithReport({ metadata: freshMeta, answers: wizard.answers });
              await writeGeneratedReadme(targetWritePath, freshReport.markdown);
              clack.log.success(`Updated ${path.relative(root, targetWritePath)} after ${filename} changed.`);
            } catch (err) {
              clack.log.warn(`Watch update error: ${err instanceof Error ? err.message : String(err)}`);
            }
          }, 400);
        });
        process.on('SIGINT', () => {
          watcher.close();
          clack.outro('Watch mode stopped.');
          process.exit(0);
        });
        return;
      }

      clack.outro(`README generated at ${path.relative(root, targetWritePath) || 'README.md'}`);
    } catch (error) {
      clack.log.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  });

await program.parseAsync(process.argv);
