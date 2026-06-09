import { ImageStorage } from '../imageStorage';
import { BackgroundRegion, BackgroundSettings } from '../types';

const MIX_BLEND_MODE_VAR = '--ebi-mix-blend-mode';

interface ActiveRegion {
  region: BackgroundRegion;
  imageUrl: string;
  opacity: number;
  size: string;
  position: string;
  blur: number;
  brightness: number;
  grayscale: number;
}

const CORRUPTION_MESSAGES = [
  'installation appears to be corrupt. Please reinstall.'
];

function buildFilter(blur: number, brightness: number, grayscale: number): string {
  const blurPx = Number(blur) || 0;
  const brightnessValue = Number(brightness) || 1;
  const grayscaleValue = Number(grayscale) || 0;
  const parts: string[] = [];

  if (blurPx > 0) {
    parts.push(`blur(${blurPx}px)`);
  }
  if (brightnessValue !== 1) {
    parts.push(`brightness(${brightnessValue})`);
  }
  if (grayscaleValue > 0) {
    parts.push(`grayscale(${grayscaleValue})`);
  }

  return parts.length ? parts.join(' ') : 'none';
}

function overlayTransform(blur: number): string {
  return Number(blur) > 0 ? 'scale(1.12)' : 'none';
}

function buildBackgroundOverlayRules(
  selectors: string[],
  region: ActiveRegion,
  options: { pseudo: '::before' | '::after'; zIndex: number; mixBlendMode: string }
): string {
  const filter = buildFilter(region.blur, region.brightness, region.grayscale);
  const backgroundSize = backgroundSizeValue(region.size);
  const bgUrl = backgroundImageUrl(region.imageUrl);
  const transform = overlayTransform(region.blur);

  return selectors
    .map(selector => {
      const pseudo = options.pseudo;
      const legacyPseudo = pseudo === '::after' ? '::before' : '::after';

      return `${selector} {
  position: relative !important;
  isolation: isolate;
  overflow: hidden;
}
${selector}${legacyPseudo} {
  content: none !important;
  display: none !important;
  background-image: none !important;
}
${selector}${pseudo} {
  content: '';
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: ${options.zIndex};
  pointer-events: none;
  opacity: ${region.opacity};
  background-image: ${bgUrl} !important;
  background-size: ${backgroundSize} !important;
  background-repeat: no-repeat !important;
  background-position: ${region.position} !important;
  filter: ${filter} !important;
  -webkit-filter: ${filter} !important;
  transform: ${transform};
  transform-origin: center;
  will-change: filter;
  mix-blend-mode: ${options.mixBlendMode};
}`;
    })
    .join('\n');
}

function backgroundSizeValue(size: string): string {
  return size === 'contain' || size === 'auto' ? size : 'cover';
}

function backgroundImageUrl(imageUrl: string): string {
  return `url(${JSON.stringify(imageUrl)})`;
}

function withPseudoElement(selectors: string, pseudo: string): string {
  return selectors
    .split(',')
    .map(part => `${part.trim()}${pseudo}`)
    .join(',\n');
}

function regionSelector(region: BackgroundRegion): string {
  switch (region) {
    case 'editor':
      return `[id='workbench.parts.editor'] .split-view-view`;
    case 'sidebar':
      return `[id='workbench.parts.sidebar'], .split-view-view > .part.sidebar`;
    case 'panel':
      return `[id='workbench.parts.panel'], .split-view-view > .part.panel`;
    case 'auxiliarybar':
      return '';
  }
}

function buildAuxiliarybarStyle(region: ActiveRegion): string {
  const roots = [
    `[id='workbench.parts.auxiliarybar']`,
    `[id='workbench.parts.unifiedsidebar']`,
    `.agent-panel`,
    `[data-component=agent-panel]`
  ];

  const variableOverrides = roots
    .map(
      root => `${root} {
  --composer-pane-background: transparent !important;
  --glass-surface-background: transparent !important;
  --glass-onboard-surface-background: transparent !important;
  --glass-sidebar-surface-background: transparent !important;
  --glass-chat-surface-background: transparent !important;
  --glass-vibrancy-on-surface-background: transparent !important;
  --cursor-bg-editor: transparent !important;
  --cursor-bg-primary: transparent !important;
  --cursor-bg-secondary: transparent !important;
  --cursor-bg-tertiary: transparent !important;
  --cursor-bg-elevated: transparent !important;
}`
    )
    .join('\n');

  const transparentTargets = [
    `[id='workbench.parts.auxiliarybar']`,
    `[id='workbench.parts.auxiliarybar'] > .content`,
    `[id='workbench.parts.auxiliarybar'] .split-view-view`,
    `[id='workbench.parts.unifiedsidebar']`,
    `[id='workbench.parts.unifiedsidebar'] > .content`,
    `[id='workbench.parts.unifiedsidebar'] .unified-agents-sidebar`,
    `.unified-agents-sidebar-content`,
    `.agent-panel`,
    `[data-component=agent-panel]`,
    `.agent-panel .glass-agent-conversation-tiling`,
    `.agent-panel .glass-agent-conversation-tiling .ui-tiling-panel`,
    `.agent-panel .glass-agent-conversation-tiling__header`,
    `.agent-panel .composer-pane`,
    `.agent-panel .composer-messages-container`,
    `.agent-panel .composer-bar`,
    `.agent-panel .monaco-workbench`,
    `.agent-panel .monaco-pane-view`,
    `.agent-panel .pane-body`,
    `.agent-panel .embedded-aux-bar-editor-container`,
    `.agent-panel .editor-group-container`,
    `.agent-panel .monaco-scrollable-element > .monaco-editor-background`
  ];

  const transparency = transparentTargets
    .map(
      selector => `${selector} {
  background: transparent !important;
  background-color: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}`
    )
    .join('\n');

  const glassReset = `
.agent-panel .glass-agent-conversation-tiling .ui-tiling-panel:not([data-focused]) {
  filter: none !important;
}
[id='workbench.parts.unifiedsidebar']::after,
[id='workbench.parts.unifiedsidebar']::before,
[id='workbench.parts.auxiliarybar'] > .content::after,
[id='workbench.parts.auxiliarybar'] > .content::before,
.unified-agents-sidebar::after,
.unified-agents-sidebar::before,
.agent-panel::after,
.agent-panel::before,
[data-component=agent-panel]::after,
[data-component=agent-panel]::before {
  content: none !important;
  display: none !important;
  background-image: none !important;
}
.ebi-agent-bg-overlay {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.ebi-agent-bg-img {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
  transform-origin: center;
  will-change: filter;
}
[id='workbench.parts.unifiedsidebar'] > .content > :not(.ebi-agent-bg-overlay),
.unified-agents-sidebar > :not(.ebi-agent-bg-overlay),
[data-component=agent-panel] > :not(.ebi-agent-bg-overlay),
.agent-panel > :not(.ebi-agent-bg-overlay) {
  position: relative;
  z-index: 1;
}`;

  return [variableOverrides, transparency, glassReset].join('\n\n');
}

function buildAuxiliarybarMountScript(region: ActiveRegion): string {
  const filter = buildFilter(region.blur, region.brightness, region.grayscale);
  const objectFit =
    region.size === 'contain' ? 'contain' : region.size === 'auto' ? 'auto' : 'cover';
  const transform = overlayTransform(region.blur);
  const configJson = JSON.stringify({
    imageUrl: region.imageUrl,
    opacity: region.opacity,
    objectFit,
    objectPosition: region.position || 'center',
    filter,
    transform
  });

  return `
(function() {
  const config = ${configJson};
  const rootSelectors = [
    "[id='workbench.parts.unifiedsidebar']",
    "[data-component=agent-panel]",
    ".unified-agents-sidebar"
  ];

  function mountAgentBackground() {
    const seen = new Set();

    for (const selector of rootSelectors) {
      for (const root of document.querySelectorAll(selector)) {
        if (!(root instanceof HTMLElement) || seen.has(root)) {
          continue;
        }
        seen.add(root);

        const computed = getComputedStyle(root);
        if (computed.position === 'static') {
          root.style.setProperty('position', 'relative', 'important');
        }

        let overlay = root.querySelector(':scope > .ebi-agent-bg-overlay');
        if (!overlay) {
          overlay = document.createElement('div');
          overlay.className = 'ebi-agent-bg-overlay';
          const img = document.createElement('img');
          img.className = 'ebi-agent-bg-img';
          img.alt = '';
          img.draggable = false;
          overlay.appendChild(img);
          root.prepend(overlay);
        }

        const img = overlay.querySelector('img');
        if (!(img instanceof HTMLImageElement)) {
          continue;
        }

        if (img.src !== config.imageUrl) {
          img.src = config.imageUrl;
        }

        img.style.objectFit = config.objectFit;
        img.style.objectPosition = config.objectPosition;
        img.style.opacity = String(config.opacity);
        img.style.filter = config.filter;
        img.style.webkitFilter = config.filter;
        img.style.transform = config.transform;
        img.style.transformOrigin = config.transform === 'none' ? '' : 'center';
      }
    }
  }

  let scheduled = false;
  function scheduleMountAgentBackground() {
    if (scheduled) {
      return;
    }
    scheduled = true;
    requestAnimationFrame(function() {
      scheduled = false;
      mountAgentBackground();
    });
  }

  mountAgentBackground();
  [250, 1000, 2500, 5000].forEach(function(ms) {
    setTimeout(mountAgentBackground, ms);
  });

  const observer = new MutationObserver(function() {
    scheduleMountAgentBackground();
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();
`;
}

function buildStandardRegionStyle(region: ActiveRegion): string {
  const selector = regionSelector(region.region);
  const filter = buildFilter(region.blur, region.brightness, region.grayscale);
  const backgroundSize = backgroundSizeValue(region.size);
  const bgUrl = backgroundImageUrl(region.imageUrl);
  const transform = overlayTransform(region.blur);

  const rules = [
    `
${withPseudoElement(selector, '')} {
  position: relative !important;
  overflow: hidden;
}
${withPseudoElement(selector, '::before')} {
  content: none !important;
  display: none !important;
  background-image: none !important;
}
${withPseudoElement(selector, '::after')} {
  content: '';
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 99;
  opacity: ${region.opacity};
  background-image: ${bgUrl} !important;
  background-size: ${backgroundSize} !important;
  background-repeat: no-repeat !important;
  background-position: ${region.position} !important;
  filter: ${filter} !important;
  -webkit-filter: ${filter} !important;
  transform: ${transform};
  transform-origin: center;
  will-change: filter;
  mix-blend-mode: var(${MIX_BLEND_MODE_VAR});
  transition: opacity 0.3s ease;
}
`
  ];

  if (region.region === 'editor') {
    rules.push(`
[id='workbench.parts.editor'] .editor-container .overflow-guard > .monaco-scrollable-element > .monaco-editor-background {
  background: none !important;
}
`);
  }

  return rules.join('\n');
}

export class CssGenerator {
  constructor(
    private readonly imageStorage: ImageStorage,
    private readonly settings: BackgroundSettings
  ) {}

  async buildScript(): Promise<string> {
    const activeRegions = await this.getActiveRegions();
    if (!activeRegions.length) {
      return '';
    }

    const style = this.buildStyle(activeRegions);
    const agentRegion = activeRegions.find(region => region.region === 'auxiliarybar');
    const agentScript = agentRegion ? buildAuxiliarybarMountScript(agentRegion) : '';

    return `
${this.buildCleanupScript()}
${this.buildThemeStyle()}
${this.buildCorruptionHideStyle()}
const style = document.createElement('style');
style.className = 'custom-background-images-style';
style.textContent = ${JSON.stringify(style)};
document.head.appendChild(style);
${agentScript}`;
  }

  private buildCleanupScript(): string {
    return `
document.querySelectorAll('.ebi-agent-bg-overlay').forEach(function(el) { el.remove(); });
document.querySelectorAll('style.custom-background-images-style').forEach(function(el) { el.remove(); });
`;
  }

  private async getActiveRegions(): Promise<ActiveRegion[]> {
    const regions: ActiveRegion[] = [];

    for (const region of Object.keys(this.settings) as BackgroundRegion[]) {
      const config = this.settings[region];
      if (!config.enabled || !config.imageFile) {
        continue;
      }

      const absolutePath = this.imageStorage.getAbsolutePath(config.imageFile);
      regions.push({
        region,
        imageUrl: this.imageStorage.toVscodeFileUrl(absolutePath),
        opacity: Math.min(Math.max(config.opacity, 0), 1),
        size: config.size || 'cover',
        position: config.position || 'center',
        blur: config.blur,
        brightness: config.brightness,
        grayscale: config.grayscale
      });
    }

    return regions;
  }

  private buildThemeStyle(): string {
    return `
const themeStyle = document.createElement('style');
themeStyle.textContent = \`
body { ${MIX_BLEND_MODE_VAR}: unset; }
body:has(> .monaco-workbench.vs-dark) { ${MIX_BLEND_MODE_VAR}: screen; }
\`;
document.head.appendChild(themeStyle);
`;
  }

  private buildCorruptionHideStyle(): string {
    const rules = CORRUPTION_MESSAGES.map(
      msg => `.notification-toast-container:has([aria-label*='${msg}']) { display: none !important; }`
    ).join('\n');

    return `
const hideStyle = document.createElement('style');
hideStyle.textContent = ${JSON.stringify(rules)};
document.head.appendChild(hideStyle);
`;
  }

  private buildStyle(regions: ActiveRegion[]): string {
    return regions
      .map(region =>
        region.region === 'auxiliarybar'
          ? buildAuxiliarybarStyle(region)
          : buildStandardRegionStyle(region)
      )
      .join('\n');
  }
}
