#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { Command } from 'commander';
import * as clack from '@clack/prompts';
import { scanRepository } from './scanner.js';
import { collectWizardAnswers } from './prompts.js';
import { generateREADMEWithReport } from './generator.js';
import { buildAgentPrompt, delegateREADME, prepareHandoff, probeAgents } from './ai.js';
import { humanizeMarkdown } from './humanizer.js';
import { writeGeneratedReadme } from './output.js';
import type { AgentId, HandoffIde } from './types.js';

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

program
  .name('repo-canvas')
  .description('Generate human-sounding README files from local repositories and GitHub without API keys')
  .option('-r, --repo <owner/repo>', 'sync simultaneously with a GitHub repository or URL')
  .option('--handoff <ide>', 'handoff to antigravity, cursor, vscode-copilot, or windsurf')
  .option('--agent <name>', 'sync with opencode, antigravity, gemini, aider, goose, claude, codex, gh copilot, or ollama')
  .option('--offline', 'use the local human-tuned template without running a coding agent')
  .option('--no-humanize', 'skip the blader/humanizer prose pass')
  .option('-o, --output <path>', 'README output path', 'README.md')
  .action(async (options: {
    repo?: string;
    handoff?: string;
    agent?: string;
    offline?: boolean;
    humanize?: boolean;
    output: string;
  }) => {
    clack.intro('repo-canvas');
    try {
      const [metadata, agents] = await Promise.all([
        scanRepository({ githubRepo: options.repo, includeGitHub: true }),
        probeAgents()
      ]);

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
        `Free agents detected: ${availableAgents.length ? availableAgents.join(', ') : 'none on PATH (offline & IDE handoff ready)'}`
      ].join('\n'), 'Detected metadata');

      if (options.handoff) {
        const ide = options.handoff as HandoffIde;
        if (!VALID_IDES.includes(ide)) {
          throw new Error(`Unsupported handoff IDE. Use ${VALID_IDES.join(', ')}.`);
        }
        const draft = generateREADMEWithReport({
          metadata,
          answers: {
            title: metadata.title,
            tagline: metadata.tagline,
            description: metadata.description,
            theme: 'Visual Hero',
            badges: true,
            directoryTree: true,
            collapsible: false,
            contributors: true,
            showcase: false,
            humanize: options.humanize !== false
          }
        }).markdown;
        const prompt = buildAgentPrompt(metadata, {
          title: metadata.title,
          tagline: metadata.tagline,
          description: metadata.description,
          theme: 'Visual Hero',
          badges: true,
          directoryTree: true,
          collapsible: false,
          contributors: true,
          showcase: false,
          humanize: options.humanize !== false
        }, draft);
        const file = await prepareHandoff(ide, prompt);
        clack.outro(`IDE handoff prepared for ${ide}: ${path.relative(process.cwd(), file)}`);
        return;
      }

      const wizard = await collectWizardAnswers(metadata, agents, {
        askAgentChoice: !options.offline && !options.agent
      });
      if (!wizard) { clack.cancel('Operation cancelled.'); return; }

      if (options.humanize === false) {
        wizard.answers.humanize = false;
      }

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
          const generatedPath = path.join(path.dirname(outputPath), 'README.generated.md');
          await writeGeneratedReadme(generatedPath, readme);
          clack.outro(`Saved ${path.relative(process.cwd(), generatedPath)}`);
          return;
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }

      await writeGeneratedReadme(outputPath, readme);
      if (metadata.owner && metadata.repo) {
        clack.note(report.githubCommands.join('\n'), 'GitHub PR sync commands');
      }
      clack.outro(`README generated at ${path.relative(process.cwd(), outputPath) || 'README.md'}`);
    } catch (error) {
      clack.log.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  });

await program.parseAsync(process.argv);
