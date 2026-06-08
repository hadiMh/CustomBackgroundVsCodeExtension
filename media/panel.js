(function () {
  const vscode = acquireVsCodeApi();

  /** @type {Record<string, any>} */
  let state = { regions: {}, regionLabels: {} };

  const persisted = vscode.getState() || { collapsed: {} };
  let initialLoadDone = false;

  function post(type, payload = {}) {
    vscode.postMessage({ type, ...payload });
  }

  function saveCollapsed() {
    vscode.setState({ collapsed: persisted.collapsed });
  }

  function isCollapsed(region) {
    return persisted.collapsed[region] === true;
  }

  function setLoading(loading) {
    const loadingEl = document.getElementById('panel-loading');
    const contentEl = document.getElementById('panel-content');
    if (loadingEl) {
      loadingEl.classList.toggle('is-hidden', !loading);
      loadingEl.setAttribute('aria-busy', loading ? 'true' : 'false');
    }
    if (contentEl) {
      contentEl.classList.toggle('is-hidden', loading);
    }
  }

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

  function applyPreviewEffects(img, config) {
    const blur = Number(config.blur) || 0;
    const filterValue = buildFilter(config);

    img.style.filter = filterValue;
    img.style.webkitFilter = filterValue;

    if (blur > 0) {
      img.style.transform = 'scale(1.12)';
      img.style.transformOrigin = 'center';
    } else {
      img.style.transform = '';
      img.style.transformOrigin = '';
    }
  }

  function formatValueLabel(field, value) {
    if (field === 'blur') {
      return `${value}px`;
    }
    return Number(value).toFixed(2);
  }

  function updatePreviewEl(card, config) {
    const previewEl = card.querySelector('.preview');
    if (!previewEl) {
      return;
    }

    previewEl.classList.toggle('empty', !config.previewDataUri);

    if (!config.previewDataUri) {
      previewEl.innerHTML = '';
      previewEl.textContent = 'No image selected';
      return;
    }

    let img = previewEl.querySelector('.preview-img');
    if (!img) {
      previewEl.innerHTML = '';
      img = document.createElement('img');
      img.className = 'preview-img';
      img.alt = 'Preview';
      previewEl.appendChild(img);
    }

    if (img.src !== config.previewDataUri) {
      img.src = config.previewDataUri;
    }

    img.style.opacity = String(config.opacity);
    applyPreviewEffects(img, config);
    img.style.objectFit = config.size === 'contain' ? 'contain' : 'cover';
    img.style.objectPosition = config.position;
  }

  function createRegionCard(region, config) {
    const card = document.createElement('details');
    card.className = 'region-card';
    card.dataset.region = region;
    card.open = !isCollapsed(region);

    card.innerHTML = `
      <summary>
        <div class="region-header-main">
          <div class="region-title">${state.regionLabels[region]}</div>
          <label class="toggle">
            <input type="checkbox" data-field="enabled" ${config.enabled ? 'checked' : ''} />
            Enabled
          </label>
        </div>
      </summary>
      <div class="region-body">
        <div class="preview ${config.previewDataUri ? '' : 'empty'}"></div>
        <div class="actions">
          <button type="button" class="primary" data-action="pick">Choose Image</button>
          <button type="button" class="secondary" data-action="clear" ${config.imageFile ? '' : 'disabled'}>Remove</button>
        </div>
        <div class="field">
          <label>Opacity <span class="value-label" data-value="opacity">${config.opacity.toFixed(2)}</span></label>
          <input type="range" data-field="opacity" min="0" max="1" step="0.01" value="${config.opacity}" />
        </div>
        <div class="field">
          <label>Blur <span class="value-label" data-value="blur">${config.blur}px</span></label>
          <input type="range" data-field="blur" min="0" max="20" step="1" value="${config.blur}" />
        </div>
        <div class="field">
          <label>Brightness <span class="value-label" data-value="brightness">${config.brightness.toFixed(2)}</span></label>
          <input type="range" data-field="brightness" min="0.2" max="2" step="0.05" value="${config.brightness}" />
        </div>
        <div class="field">
          <label>Grayscale <span class="value-label" data-value="grayscale">${config.grayscale.toFixed(2)}</span></label>
          <input type="range" data-field="grayscale" min="0" max="1" step="0.05" value="${config.grayscale}" />
        </div>
        <div class="field">
          <label>Size</label>
          <select data-field="size">
            <option value="cover" ${config.size === 'cover' ? 'selected' : ''}>Cover</option>
            <option value="contain" ${config.size === 'contain' ? 'selected' : ''}>Contain</option>
            <option value="auto" ${config.size === 'auto' ? 'selected' : ''}>Auto</option>
          </select>
        </div>
        <div class="field">
          <label>Position</label>
          <select data-field="position">
            ${['center', 'top', 'bottom', 'left', 'right', 'top left', 'top right', 'bottom left', 'bottom right']
              .map(
                pos =>
                  `<option value="${pos}" ${config.position === pos ? 'selected' : ''}>${pos}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
    `;

    updatePreviewEl(card, config);

    card.addEventListener('toggle', () => {
      persisted.collapsed[region] = !card.open;
      saveCollapsed();
    });

    return card;
  }

  function applyRegionUpdate(region, config) {
    state.regions[region] = { ...state.regions[region], ...config };

    const card = document.querySelector(`[data-region="${region}"]`);
    if (!card) {
      return;
    }

    const merged = state.regions[region];

    const enabledInput = card.querySelector('[data-field="enabled"]');
    if (enabledInput instanceof HTMLInputElement) {
      enabledInput.checked = merged.enabled;
    }

    ['opacity', 'blur', 'brightness', 'grayscale'].forEach(field => {
      const input = card.querySelector(`[data-field="${field}"]`);
      if (input instanceof HTMLInputElement) {
        input.value = String(merged[field]);
      }
      const valueLabel = card.querySelector(`[data-value="${field}"]`);
      if (valueLabel) {
        valueLabel.textContent = formatValueLabel(field, merged[field]);
      }
    });

    ['size', 'position'].forEach(field => {
      const select = card.querySelector(`[data-field="${field}"]`);
      if (select instanceof HTMLSelectElement) {
        select.value = merged[field];
      }
    });

    const clearBtn = card.querySelector('[data-action="clear"]');
    if (clearBtn instanceof HTMLButtonElement) {
      clearBtn.disabled = !merged.imageFile;
    }

    updatePreviewEl(card, merged);
  }

  function render() {
    const regionsRoot = document.getElementById('regions');
    if (!regionsRoot) {
      return;
    }

    regionsRoot.innerHTML = '';

    Object.keys(state.regionLabels).forEach(region => {
      const config = state.regions[region];
      regionsRoot.appendChild(createRegionCard(region, config));
    });
  }

  document.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }

    if (target.id === 'preview' || target.closest('#preview')) {
      event.preventDefault();
      post('preview');
      return;
    }

    if (target.id === 'apply' || target.closest('#apply')) {
      event.preventDefault();
      post('apply');
      return;
    }

    if (target.id === 'disable' || target.closest('#disable')) {
      event.preventDefault();
      post('disable');
      return;
    }

    const actionEl = target.closest('[data-action]');
    if (!(actionEl instanceof HTMLElement)) {
      return;
    }

    const card = target.closest('[data-region]');
    if (!(card instanceof HTMLElement) || !card.dataset.region) {
      return;
    }

    const region = card.dataset.region;
    const action = actionEl.dataset.action;

    if (action === 'pick') {
      event.preventDefault();
      event.stopPropagation();
      post('pickImage', { region });
      return;
    }

    if (action === 'clear') {
      event.preventDefault();
      event.stopPropagation();
      post('clearImage', { region });
    }
  });

  document.addEventListener('click', event => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.dataset.field === 'enabled') {
      event.stopPropagation();
    }
  });

  document.addEventListener('input', event => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
      return;
    }

    const field = target.dataset.field;
    if (!field) {
      return;
    }

    const card = target.closest('[data-region]');
    if (!(card instanceof HTMLElement) || !card.dataset.region) {
      return;
    }

    const region = card.dataset.region;

    let value;
    if (target.type === 'checkbox') {
      value = target.checked;
    } else if (target.type === 'range') {
      value = Number(target.value);
      const valueLabel = card.querySelector(`[data-value="${field}"]`);
      if (valueLabel) {
        valueLabel.textContent = formatValueLabel(field, value);
      }
    } else {
      value = target.value;
    }

    if (state.regions[region]) {
      state.regions[region] = { ...state.regions[region], [field]: value };
      updatePreviewEl(card, state.regions[region]);
    }

    post('updateRegion', { region, patch: { [field]: value } });
  });

  window.addEventListener('message', event => {
    const message = event.data;

    if (message.type === 'loading') {
      if (!initialLoadDone) {
        setLoading(true);
      }
      return;
    }

    if (message.type === 'state') {
      state = message.payload;
      render();
      setLoading(false);
      initialLoadDone = true;
      return;
    }

    if (message.type === 'regionUpdate') {
      applyRegionUpdate(message.region, message.config);
    }
  });

  setLoading(true);
  post('ready');
})();
