export type BackgroundRegion = 'editor' | 'sidebar' | 'panel' | 'auxiliarybar';

export const BACKGROUND_REGIONS: BackgroundRegion[] = [
  'editor',
  'sidebar',
  'panel',
  'auxiliarybar'
];

export const REGION_LABELS: Record<BackgroundRegion, string> = {
  editor: 'Editor',
  sidebar: 'Sidebar',
  panel: 'Bottom Panel (Terminal, Problems, …)',
  auxiliarybar: 'Agent / Secondary Sidebar'
};

export interface RegionBackgroundConfig {
  enabled: boolean;
  /** Filename relative to the extension images storage folder */
  imageFile?: string;
  opacity: number;
  size: 'cover' | 'contain' | 'auto';
  position: string;
  blur: number;
  brightness: number;
  grayscale: number;
}

export type BackgroundSettings = Record<BackgroundRegion, RegionBackgroundConfig>;

export function createDefaultRegionConfig(): RegionBackgroundConfig {
  return {
    enabled: false,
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
