import type { RepositoryMetadata } from './types.js';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getLanguageColor(language: string): string {
  const lower = language.toLowerCase();
  if (lower.includes('typescript')) return '#3b82f6';
  if (lower.includes('javascript')) return '#eab308';
  if (lower.includes('python')) return '#22c55e';
  if (lower.includes('rust')) return '#f97316';
  if (lower.includes('go')) return '#06b6d4';
  return '#2563eb';
}

export function generateAutoLogoSvg(metadata: Pick<RepositoryMetadata, 'title' | 'language' | 'tagline'>): string {
  const title = (metadata.title || 'project').trim();
  const initials = title
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'RC';
  const accent = getLanguageColor(metadata.language || '');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 112" width="420" height="112" role="img" aria-label="${escapeXml(title)} logo">
  <defs>
    <linearGradient id="rcBrandGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#06b6d4" />
      <stop offset="100%" stop-color="${accent}" />
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="416" height="108" rx="14" fill="#0f172a" stroke="#334155" stroke-width="2" />
  <rect x="18" y="18" width="76" height="76" rx="14" fill="#1e293b" stroke="url(#rcBrandGrad)" stroke-width="2.5" />
  <text x="56" y="65" text-anchor="middle" fill="#f1f5f9" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="28" font-weight="700">${escapeXml(initials)}</text>
  <text x="114" y="54" fill="#f1f5f9" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="26" font-weight="700">${escapeXml(title.slice(0, 22))}</text>
  <text x="114" y="80" fill="#94a3b8" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13">${escapeXml((metadata.language || 'Open Source').slice(0, 24))}</text>
</svg>
`;
}

export function generateDemoSvg(
  metadata: RepositoryMetadata,
  options: { logoDataUri?: string } = {}
): string {
  const slug = metadata.owner && metadata.repo ? `${metadata.owner}/${metadata.repo}` : metadata.title;
  const accent = getLanguageColor(metadata.language || '');
  const detectedLine = [
    slug,
    metadata.language,
    metadata.packageManager,
    metadata.license && metadata.license !== 'Not specified' ? metadata.license : ''
  ].filter(Boolean).join(' · ');

  const infraParts: string[] = [];
  if (metadata.ciWorkflows?.length) infraParts.push(`${metadata.ciWorkflows.length} CI workflow`);
  if (metadata.dockerfiles?.length) infraParts.push(metadata.dockerfiles[0]);
  if (metadata.github?.stars !== undefined) infraParts.push(`${metadata.github.stars} stars`);
  const infraLine = infraParts.join(' · ') || `${metadata.dependencies.length} dependencies detected`;

  const logoBlock = options.logoDataUri
    ? `<image href="${escapeXml(options.logoDataUri)}" x="20" y="52" width="42" height="42" preserveAspectRatio="xMidYMid slice" />`
    : `<rect x="20" y="52" width="42" height="42" rx="8" fill="#1e293b" stroke="${accent}" stroke-width="2" />
       <text x="41" y="79" text-anchor="middle" fill="#f1f5f9" font-family="'JetBrains Mono', monospace" font-size="16" font-weight="700">${escapeXml((metadata.title || 'R').slice(0, 2).toUpperCase())}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 440" width="860" height="440" role="img" aria-label="Animated terminal walkthrough for ${escapeXml(metadata.title)}">
  <style>
    .bg { fill: #0f172a; }
    .chrome { fill: #1e293b; }
    .border { fill: none; stroke: #334155; stroke-width: 1.5; }
    .title { fill: #94a3b8; font: 600 13px 'JetBrains Mono', ui-monospace, monospace; }
    .mono { font: 400 13.5px 'JetBrains Mono', ui-monospace, monospace; }
    .cmd { fill: #f1f5f9; }
    .muted { fill: #94a3b8; }
    .accent { fill: #60a5fa; }
    .ok { fill: #4ade80; }
    .step { opacity: 0; animation: appear 11s infinite; }
    .s1 { animation-delay: 0s; }
    .s2 { animation-delay: 1.4s; }
    .s3 { animation-delay: 2.8s; }
    .s4 { animation-delay: 4.3s; }
    .s5 { animation-delay: 5.8s; }
    .s6 { animation-delay: 7.4s; }
    .cursor { fill: #60a5fa; animation: blink 1s step-end infinite; }
    @keyframes appear {
      0%, 7% { opacity: 0; }
      10%, 94% { opacity: 1; }
      97%, 100% { opacity: 0; }
    }
    @keyframes blink { 50% { opacity: 0; } }
  </style>

  <rect x="2" y="2" width="856" height="436" rx="10" class="bg" />
  <path d="M2 12 C2 6 6 2 12 2 L848 2 C854 2 858 6 858 12 L858 40 L2 40 Z" class="chrome" />
  <rect x="2" y="2" width="856" height="436" rx="10" class="border" />

  <circle cx="24" cy="21" r="6" fill="#ef4444" />
  <circle cx="44" cy="21" r="6" fill="#f59e0b" />
  <circle cx="64" cy="21" r="6" fill="#22c55e" />
  <text x="430" y="25" text-anchor="middle" class="title">${escapeXml(metadata.title)} — quick start walkthrough</text>

  ${logoBlock}
  <text x="76" y="70" fill="#f1f5f9" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="18" font-weight="700">${escapeXml(metadata.title)}</text>
  <text x="76" y="90" class="mono muted">${escapeXml(detectedLine.slice(0, 74))}</text>

  <g class="mono">
    <g class="step s1">
      <text x="24" y="132" class="accent">$</text>
      <text x="42" y="132" class="cmd">${escapeXml(metadata.installCommand)}</text>
      <text x="24" y="156" class="muted">│  ${escapeXml(infraLine.slice(0, 76))}</text>
    </g>

    <g class="step s2">
      <text x="24" y="192" class="accent">$</text>
      <text x="42" y="192" class="cmd">${escapeXml(metadata.runCommand)}</text>
    </g>

    <g class="step s3">
      <text x="24" y="226" class="ok">✓</text>
      <text x="42" y="226" class="cmd">Repository scanned · README + clickable Mermaid ready</text>
    </g>

    <g class="step s4">
      <text x="24" y="260" class="ok">✓</text>
      <text x="42" y="260" class="cmd">blader/humanizer pass applied (zero API keys needed)</text>
    </g>

    <g class="step s5">
      <text x="24" y="294" class="accent">PS&gt;</text>
      <text x="58" y="294" class="muted" font-size="11.5">${escapeXml((metadata.powershellInstall || metadata.runCommand).slice(0, 106))}</text>
    </g>

    <g class="step s6">
      <text x="24" y="340" class="ok">Ready.</text>
      <text x="84" y="340" class="muted">Explore ${escapeXml(slug)} or run npx repo-canvas</text>
      <text x="24" y="384" class="accent">$</text>
      <rect x="42" y="371" width="9" height="16" class="cursor" />
    </g>
  </g>
</svg>
`;
}
