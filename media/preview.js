(function () {
  const vscode = acquireVsCodeApi();

  let state = { regions: {}, regionLabels: {} };

  const REGION_MAP = {
    sidebar: 'sidebar',
    editor: 'editor',
    panel: 'panel',
    auxiliarybar: 'agent'
  };

  function buildFilter(config) {
    const blur = Number(config.blur) || 0;
    const brightness = Number(config.brightness) || 1;
    const grayscale = Number(config.grayscale) || 0;
    const parts = [];

    if (blur > 0) {
      parts.push(`blur(${blur}px)`);
    }
    if (brightness !== 1) {
      parts.push(`brightness(${brightness})`);
    }
    if (grayscale > 0) {
      parts.push(`grayscale(${grayscale})`);
    }

    return parts.length ? parts.join(' ') : 'none';
  }

  function applyBgEffects(target, config) {
    const blur = Number(config.blur) || 0;
    const filterValue = buildFilter(config);

    target.style.filter = filterValue;
    target.style.webkitFilter = filterValue;
    target.style.willChange = filterValue === 'none' ? '' : 'filter';

    if (blur > 0) {
      target.style.transform = 'scale(1.12)';
      target.style.transformOrigin = 'center';
    } else {
      target.style.transform = '';
      target.style.transformOrigin = '';
    }
  }

  function ensureBgImage(bg, config) {
    let img = bg.querySelector('.sim-region__bg-img');
    if (!img) {
      bg.textContent = '';
      img = document.createElement('img');
      img.className = 'sim-region__bg-img';
      img.alt = '';
      img.draggable = false;
      bg.appendChild(img);
    }

    if (img.src !== config.previewImageUri) {
      img.src = config.previewImageUri;
    }

    img.style.objectFit =
      config.size === 'contain' ? 'contain' : config.size === 'auto' ? 'none' : 'cover';
    img.style.objectPosition = config.position;
    img.style.opacity = String(config.opacity);
    applyBgEffects(img, config);
  }

  function applyRegion(regionKey, config, label) {
    const domKey = REGION_MAP[regionKey];
    if (!domKey) {
      return;
    }

    const el = document.querySelector(`.sim-${domKey}`);
    if (!(el instanceof HTMLElement)) {
      return;
    }

    const bg = el.querySelector('.sim-region__bg');
    if (!(bg instanceof HTMLElement)) {
      return;
    }

    let badge = el.querySelector('.sim-region-label');
    if (!(badge instanceof HTMLElement)) {
      badge = document.createElement('span');
      badge.className = 'sim-region-label';
      el.appendChild(badge);
    }
    badge.textContent = label;

    el.classList.toggle('sim-region--disabled', !config.enabled);
    el.classList.toggle('sim-region--empty', !config.previewImageUri);

    if (!config.enabled || !config.previewImageUri) {
      bg.textContent = '';
      bg.style.backgroundImage = '';
      bg.style.opacity = '';
      bg.style.filter = '';
      bg.style.webkitFilter = '';
      bg.style.transform = '';
      return;
    }

    ensureBgImage(bg, config);
  }

  function render() {
    Object.keys(state.regionLabels).forEach(region => {
      const config = state.regions[region];
      if (config) {
        applyRegion(region, config, state.regionLabels[region]);
      }
    });
  }

  window.addEventListener('message', event => {
    const message = event.data;
    if (!message || typeof message !== 'object') {
      return;
    }

    if (message.type === 'state') {
      if (isPreviewState(message.payload)) {
        state = message.payload;
        render();
      }
      return;
    }

    if (message.type === 'regionPatch') {
      const { region, patch } = message;
      if (!state.regions[region]) {
        return;
      }
      state.regions[region] = { ...state.regions[region], ...patch };
      applyRegion(region, state.regions[region], state.regionLabels[region]);
      return;
    }

    if (message.type === 'regionUpdate') {
      const { region, config } = message;
      if (!state.regions[region]) {
        return;
      }
      state.regions[region] = { ...state.regions[region], ...config };
      applyRegion(region, state.regions[region], state.regionLabels[region]);
    }
  });

  vscode.postMessage({ type: 'ready' });

  function isPreviewState(value) {
    return (
      value &&
      typeof value === 'object' &&
      value.regions &&
      typeof value.regions === 'object' &&
      value.regionLabels &&
      typeof value.regionLabels === 'object'
    );
  }
})();
