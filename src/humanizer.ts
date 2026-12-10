import type { HumanizeChange, HumanizeResult } from './types.js';

export const HUMANIZER_AGENT_RULES = [
  'Follow blader/humanizer (Wikipedia Signs of AI Writing) rules when writing or editing:',
  '- Never use AI puffery or hype words (delve, tapestry, testament, robust, seamless, cutting-edge, game-changing, revolutionary, elevate, empower, leverage, utilize, supercharge, unlock, meticulously crafted, streamlined).',
  '- Avoid vague "-ing" filler clauses ("ensuring reliability", "highlighting its capabilities", "making it easier than ever").',
  '- Avoid forced rule-of-three lists and repetitive sentence openings.',
  '- Do not start with promotional throat-clearing ("In today\'s fast-paced...", "Whether you\'re a seasoned developer...").',
  '- Write in plain, direct developer prose with specific commands, real trade-offs, and the creator\'s own voice.',
  '- Keep em-dashes sparse; prefer periods or simple parentheses.'
].join('\n');

interface RewriteRule {
  patternName: string;
  regex: RegExp;
  replacement: string;
  reason: string;
}

const REWRITE_RULES: RewriteRule[] = [
  {
    patternName: 'AI throat-clearing',
    regex: /\bIn today'?s fast-paced[^,.?!]*(?:,\s*|[.?!]\s*)/gi,
    replacement: '',
    reason: 'Removed generic AI introductory filler.'
  },
  {
    patternName: 'AI audience cliché',
    regex: /\bWhether you'?re a seasoned[^,.?!]*(?:,\s*|[.?!]\s*)/gi,
    replacement: '',
    reason: 'Removed promotional reader-hook cliché.'
  },
  {
    patternName: 'Puffery: delve',
    regex: /\bdelve(?:s|d)? into\b/gi,
    replacement: 'explore',
    reason: 'Replaced "delve into" with plain language.'
  },
  {
    patternName: 'Puffery: tapestry',
    regex: /\ba rich tapestry of\b/gi,
    replacement: 'a mix of',
    reason: 'Replaced inflated metaphor with direct phrasing.'
  },
  {
    patternName: 'Puffery: testament',
    regex: /\bserves as a testament to\b/gi,
    replacement: 'shows',
    reason: 'Replaced inflated significance phrase.'
  },
  {
    patternName: 'AI buzzword: seamlessly',
    regex: /\bseamlessly\b/gi,
    replacement: 'directly',
    reason: 'Replaced "seamlessly" with concrete adverb.'
  },
  {
    patternName: 'AI buzzword: seamless',
    regex: /\bseamless\b/gi,
    replacement: 'smooth',
    reason: 'Replaced "seamless" with plain adjective.'
  },
  {
    patternName: 'AI buzzword: robust',
    regex: /\brobust\b/gi,
    replacement: 'reliable',
    reason: 'Replaced overused "robust" with specific descriptor.'
  },
  {
    patternName: 'AI buzzword: cutting-edge',
    regex: /\b(?:cutting-edge|state-of-the-art)\b/gi,
    replacement: 'current',
    reason: 'Removed promotional hype adjective.'
  },
  {
    patternName: 'AI buzzword: game-changing',
    regex: /\b(?:game-changing|revolutionary|groundbreaking)\b/gi,
    replacement: 'practical',
    reason: 'Removed exaggerated claim.'
  },
  {
    patternName: 'AI verb: leverage / utilize',
    regex: /\b(?:leverage|utilize)(s|d)?\b/gi,
    replacement: 'use$1',
    reason: 'Replaced corporate/AI verb with "use".'
  },
  {
    patternName: 'AI verb: empower',
    regex: /\bempower(s|ed|ing)?\b/gi,
    replacement: 'help$1',
    reason: 'Replaced promotional verb with "help".'
  },
  {
    patternName: 'AI verb: elevate',
    regex: /\belevate(s|d)?\b/gi,
    replacement: 'improve$1',
    reason: 'Replaced promotional verb with "improve".'
  },
  {
    patternName: 'AI verb: streamline',
    regex: /\bstreamline(s|d)?\b/gi,
    replacement: 'simplify$1',
    reason: 'Replaced buzzword verb with "simplify".'
  },
  {
    patternName: 'AI verb: supercharge',
    regex: /\bsupercharge(s|d)?\b/gi,
    replacement: 'speed up',
    reason: 'Removed hype phrasing.'
  },
  {
    patternName: 'AI phrase: unlock the power',
    regex: /\bunlock the (?:full )?power of\b/gi,
    replacement: 'work with',
    reason: 'Removed promotional cliché.'
  },
  {
    patternName: 'AI phrase: meticulously crafted',
    regex: /\bmeticulously (?:crafted|designed|engineered)\b/gi,
    replacement: 'built',
    reason: 'Replaced overstated phrasing.'
  },
  {
    patternName: 'AI phrase: comprehensive suite',
    regex: /\ba comprehensive suite of\b/gi,
    replacement: 'a set of',
    reason: 'Replaced generic promotional phrase.'
  },
  {
    patternName: 'AI phrase: effortlessly',
    regex: /\beffortlessly\b/gi,
    replacement: 'quickly',
    reason: 'Replaced exaggerated adverb.'
  },
  {
    patternName: 'AI transition: it is worth noting',
    regex: /\bIt is worth noting that\b/gi,
    replacement: 'Note that',
    reason: 'Trimmed filler transition.'
  },
  {
    patternName: 'AI copula avoidance: serves as',
    regex: /\bserves as a\b/gi,
    replacement: 'is a',
    reason: 'Replaced copula avoidance with "is a".'
  }
];

function preserveCase(source: string, replacement: string): string {
  if (!source || !replacement) return replacement;
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function humanizeProseSegment(segment: string, changes: HumanizeChange[]): string {
  let out = segment;

  for (const rule of REWRITE_RULES) {
    out = out.replace(rule.regex, (match, group1 = '') => {
      const rawReplacement = rule.replacement.replace('$1', group1);
      const finalReplacement = preserveCase(match, rawReplacement);
      changes.push({
        pattern: rule.patternName,
        original: match.trim(),
        replacement: finalReplacement.trim() || '(removed)',
        reason: rule.reason
      });
      return finalReplacement;
    });
  }

  // Collapse excessive em-dashes in a single line (more than 1 em-dash pair reads as AI cadence)
  const emDashCount = (out.match(/\s—\s/g) ?? []).length;
  if (emDashCount >= 2) {
    const before = out;
    out = out.replace(/\s—\s/g, ', ');
    changes.push({
      pattern: 'Em-dash overuse',
      original: before.trim(),
      replacement: out.trim(),
      reason: 'Replaced repeated em-dash interruptions with commas.'
    });
  }

  return out.replace(/  +/g, ' ');
}

export function humanizeMarkdown(markdown: string): HumanizeResult {
  const lines = markdown.split(/\r?\n/);
  const changes: HumanizeChange[] = [];
  let inCodeBlock = false;

  const processed = lines.map((line) => {
    if (line.trim().startsWith('```')) {
      inCodeBlock = !inCodeBlock;
      return line;
    }
    if (inCodeBlock) return line;

    const trimmed = line.trim();
    if (
      !trimmed ||
      trimmed.startsWith('<') ||
      trimmed.startsWith('<!--') ||
      trimmed.startsWith('[![') ||
      trimmed.startsWith('![')
    ) {
      return line;
    }

    // Protect inline code and markdown links from modification
    const placeholders: string[] = [];
    const masked = line.replace(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/g, (match) => {
      const idx = placeholders.push(match) - 1;
      return `\u0000KEEP_${idx}\u0000`;
    });

    const rewritten = humanizeProseSegment(masked, changes);
    return rewritten.replace(/\u0000KEEP_(\d+)\u0000/g, (_, idx) => placeholders[Number(idx)] ?? '');
  });

  return {
    markdown: processed.join('\n').replace(/\n{3,}/g, '\n\n'),
    changes
  };
}
