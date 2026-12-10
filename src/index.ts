#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { Command } from 'commander';
import * as clack from '@clack/prompts';
import { scanRepository } from './scanner.js';
import { collectAnswers } from './prompts.js';
import { generateREADME } from './generator.js';
import { delegateREADME, prepareHandoff } from './ai.js';

const program = new Command();

program
  .name('repo-canvas')
  .description('Generate polished README files from local repository metadata')
  .option('--handoff <ide>', 'handoff to antigravity, cursor, or vscode-copilot')
  .option('--agent <name>', 'use claude, codex, gh copilot, api, or ollama')
  .option('--offline', 'use the local template instead of AI')
  .option('-o, --output <path>', 'README output path', 'README.md')
  .action(async (options: { handoff?: string; agent?: string; offline?: boolean; output: string }) => {
    clack.intro('repo-canvas');
    try {
      const metadata = await scanRepository();
      clack.note([
        `Repository: ${metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : 'not detected'}`,
        `Language: ${metadata.language}`,
        `Package manager: ${metadata.packageManager}`,
        `License: ${metadata.license}`
      ].join('\n'), 'Detected metadata');

      if (options.handoff) {
        const ide = options.handoff as 'antigravity' | 'cursor' | 'vscode-copilot';
        if (!['antigravity', 'cursor', 'vscode-copilot'].includes(ide)) {
          throw new Error('Unsupported handoff IDE. Use antigravity, cursor, or vscode-copilot.');
        }
        const prompt = `Generate an attractive README.md for ${metadata.owner}/${metadata.repo || metadata.title}.\n\nDetected metadata:\n${JSON.stringify(metadata, null, 2)}\n`;
        const file = await prepareHandoff(ide, prompt);
        clack.outro(`IDE handoff prepared for ${ide}: ${path.relative(process.cwd(), file)}`);
        return;
      }

      const answers = await collectAnswers(metadata);
      if (!answers) { clack.cancel('Operation cancelled.'); return; }

      let readme = generateREADME({ metadata, answers });

      if (!options.offline && options.agent) {
        const agent = options.agent as 'claude' | 'codex' | 'gh copilot' | 'api' | 'ollama';
        const prompt = `Improve the following README Markdown. Preserve its structure and GitHub Flavored Markdown, but make the writing polished and engaging. Return Markdown only, with no fences or commentary.\n\n${readme}`;
        try {
          const delegated = await delegateREADME({ prompt, preferredAgent: agent });
          if (delegated.trim()) readme = delegated.trim();
          clack.log.success(`README refined with ${agent}`);
        } catch (error) {
          clack.log.warn(`${error instanceof Error ? error.message : String(error)} Falling back to the offline template.`);
        }
      }

      const outputPath = path.resolve(options.output);

      try {
        await fs.access(outputPath);
        const choice = await clack.select({
          message: 'README already exists',
          options: [
            { value: 'overwrite', label: 'Overwrite README.md' },
            { value: 'generated', label: 'Save as README.generated.md' },
            { value: 'cancel', label: 'Cancel' }
          ]
        });
        if (clack.isCancel(choice) || choice === 'cancel') { clack.cancel('Operation cancelled.'); return; }
        if (choice === 'generated') {
          const generatedPath = path.join(path.dirname(outputPath), 'README.generated.md');
          await fs.writeFile(generatedPath, readme, 'utf8');
          clack.outro(`Saved ${path.relative(process.cwd(), generatedPath)}`);
          return;
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }

      await fs.writeFile(outputPath, readme, 'utf8');
      clack.outro(`README generated at ${path.relative(process.cwd(), outputPath) || 'README.md'}`);
    } catch (error) {
      clack.log.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  });

await program.parseAsync(process.argv);
