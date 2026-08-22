export type BackgroundRegion = 'editor' | 'sidebar' | 'panel' | 'auxiliarybar';
export type BackgroundSize = 'cover' | 'contain' | 'auto';
export type BackgroundPosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'left'
  | 'right'
  | 'top left'
  | 'top right'
  | 'bottom left'
  | 'bottom right';

export const BACKGROUND_REGIONS: readonly BackgroundRegion[] = [
  'editor',
  'sidebar',
  'panel',
  'auxiliarybar'
];

export const BACKGROUND_SIZES: readonly BackgroundSize[] = ['cover', 'contain', 'auto'];

export const BACKGROUND_POSITIONS: readonly BackgroundPosition[] = [
  'center',
  'top',
  'bottom',
  'left',
  'right',
  'top left',
  'top right',
  'bottom left',
  'bottom right'
];

export const REGION_LABELS: Record<BackgroundRegion, string> = {
  editor: 'Editor',
  sidebar: 'Sidebar',
  panel: 'Bottom Panel (Terminal, Problems, …)',
  auxiliarybar: 'Auxiliary Bar / Agent Sidebar'
};

export interface RegionBackgroundConfig {
  enabled: boolean;
  imageFile: string | undefined;
  opacity: number;
  size: BackgroundSize;
  position: BackgroundPosition;
  blur: number;
  brightness: number;
  grayscale: number;
}

export type BackgroundSettings = Record<BackgroundRegion, RegionBackgroundConfig>;
export type RegionSettingsPatch = Partial<Omit<RegionBackgroundConfig, 'imageFile'>>;

const REGION_PATCH_FIELDS = [
  'enabled',
  'opacity',
  'blur',
  'brightness',
  'grayscale',
  'size',
  'position'
] as const;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(Math.max(value, min), max);
}

export function isBackgroundRegion(value: unknown): value is BackgroundRegion {
  return (
    typeof value === 'string' &&
    BACKGROUND_REGIONS.includes(value as BackgroundRegion)
  );
}

export function isBackgroundSize(value: unknown): value is BackgroundSize {
  return typeof value === 'string' && BACKGROUND_SIZES.includes(value as BackgroundSize);
}

export function isBackgroundPosition(value: unknown): value is BackgroundPosition {
  return (
    typeof value === 'string' &&
    BACKGROUND_POSITIONS.includes(value as BackgroundPosition)
  );
}

export function createDefaultRegionConfig(): RegionBackgroundConfig {
  return {
    enabled: false,
    imageFile: undefined,
    opacity: 0.15,
    size: 'cover',
    position: 'center',
    blur: 0,
    brightness: 1,
    grayscale: 0
  };
}

export function createDefaultSettings(): BackgroundSettings {
  return {
    editor: createDefaultRegionConfig(),
    sidebar: createDefaultRegionConfig(),
    panel: createDefaultRegionConfig(),
    auxiliarybar: createDefaultRegionConfig()
  };
}

export function normalizeRegionConfig(value: unknown): RegionBackgroundConfig {
  const defaults = createDefaultRegionConfig();
  const record = asRecord(value);

  return {
    enabled: typeof record?.enabled === 'boolean' ? record.enabled : defaults.enabled,
    imageFile:
      typeof record?.imageFile === 'string' && record.imageFile.length > 0
        ? record.imageFile
        : undefined,
    opacity: clampNumber(record?.opacity, defaults.opacity, 0, 1),
    size: isBackgroundSize(record?.size) ? record.size : defaults.size,
    position: isBackgroundPosition(record?.position) ? record.position : defaults.position,
    blur: clampNumber(record?.blur, defaults.blur, 0, 20),
    brightness: clampNumber(record?.brightness, defaults.brightness, 0.2, 2),
    grayscale: clampNumber(record?.grayscale, defaults.grayscale, 0, 1)
  };
}

export function normalizeSettings(value: unknown): BackgroundSettings {
  const record = asRecord(value);

  return {
    editor: normalizeRegionConfig(record?.editor),
    sidebar: normalizeRegionConfig(record?.sidebar),
    panel: normalizeRegionConfig(record?.panel),
    auxiliarybar: normalizeRegionConfig(record?.auxiliarybar)
  };
}

function assertNumber(
  value: unknown,
  field: string,
  min: number,
  max: number
): number {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  ) {
    throw new Error(`Invalid ${field} value.`);
  }
  return value;
}

export function parseRegionPatch(value: unknown): RegionSettingsPatch {
  const record = asRecord(value);
  if (!record) {
    throw new Error('Invalid region update.');
  }

  for (const key of Object.keys(record)) {
    if (!(REGION_PATCH_FIELDS as readonly string[]).includes(key)) {
      throw new Error(`Unsupported region setting: ${key}`);
    }
  }

  const patch: RegionSettingsPatch = {};
  if ('enabled' in record) {
    if (typeof record.enabled !== 'boolean') {
      throw new Error('Invalid enabled value.');
    }
    patch.enabled = record.enabled;
  }
  if ('opacity' in record) {
    patch.opacity = assertNumber(record.opacity, 'opacity', 0, 1);
  }
  if ('blur' in record) {
    patch.blur = assertNumber(record.blur, 'blur', 0, 20);
  }
  if ('brightness' in record) {
    patch.brightness = assertNumber(record.brightness, 'brightness', 0.2, 2);
  }
  if ('grayscale' in record) {
    patch.grayscale = assertNumber(record.grayscale, 'grayscale', 0, 1);
  }
  if ('size' in record) {
    if (!isBackgroundSize(record.size)) {
      throw new Error('Invalid size value.');
    }
    patch.size = record.size;
  }
  if ('position' in record) {
    if (!isBackgroundPosition(record.position)) {
      throw new Error('Invalid position value.');
    }
    patch.position = record.position;
  }

  return patch;
}
