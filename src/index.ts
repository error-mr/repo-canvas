#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { Command } from 'commander';
import * as clack from '@clack/prompts';
import { scanRepository } from './scanner.js';
import { collectAnswers } from './prompts.js';
import { generateREADME } from './generator.js';

const program = new Command();

program
  .name('repo-canvas')
  .description('Generate attractive README files from local repository metadata')
  .option('--handoff <ide>', 'handoff to antigravity, cursor, or vscode-copilot')
  .option('--offline', 'use local templates without AI')
  .option('-o, --output <path>', 'README output path', 'README.md')
  .action(async (options) => {
    clack.intro('repo-canvas');

    try {
      const metadata = await scanRepository();
      clack.note([
        `Repository: ${metadata.owner}/${metadata.repo}`.replace(/^\/$/, 'unknown'),
        `Language: ${metadata.language}`,
        `Package manager: ${metadata.packageManager}`,
        `License: ${metadata.license}`
      ].join('\n'), 'Detected metadata');

      if (options.handoff) {
        const supported = ['antigravity', 'cursor', 'vscode-copilot'];
        if (!supported.includes(options.handoff)) throw new Error(`Unsupported handoff IDE: ${options.handoff}`);
        clack.outro(`IDE handoff prepared for ${options.handoff}.`);
        return;
      }

      const answers = await collectAnswers(metadata);
      if (!answers) {
        clack.cancel('Operation cancelled.');
        return;
      }

      const readme = generateREADME({ metadata, answers });
      const outputPath = path.resolve(options.output);

      try {
        await fs.access(outputPath);
        const result = await clack.select({
          message: 'README.md already exists. What should repo-canvas do?',
          options: [
            { value: 'overwrite', label: 'Overwrite README.md' },
            { value: 'generated', label: 'Save as README.generated.md' }
          ]
        });
        if (result === 'generated') {
          await fs.writeFile(path.join(path.dirname(outputPath), 'README.generated.md'), readme, 'utf8');
          clack.outro('Saved README.generated.md');
          return;
        }
      } catch {
        // Output file does not exist; continue with normal write.
      }

      await fs.writeFile(outputPath, readme, 'utf8');
      clack.outro(`README generated at ${path.relative(process.cwd(), outputPath) || 'README.md'}`);
    } catch (error) {
      clack.log.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    }
  });

program.parseAsync(process.argv);
