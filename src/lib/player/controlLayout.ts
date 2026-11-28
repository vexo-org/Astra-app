export const PLAYER_CONTROL_IDS = [
  'sleep',
  'lock',
  'cast',
  'audio',
  'subtitle',
  'speed',
  'pip',
  'server',
  'resize',
  'episodes',
  'next',
  'settings',
  'decoder',
] as const;

export type PlayerControlId = (typeof PLAYER_CONTROL_IDS)[number];
export type PlayerControlBar = 'top' | 'bottom' | 'more';
export type PlayerControlLayout = Record<PlayerControlBar, PlayerControlId[]>;
export const MAX_TOP_CONTROLS = 5;

export interface PlayerControlMeta {
  id: PlayerControlId;
  title: string;
  shortLabel: string;
  label: string;
  icon: keyof typeof import('@expo/vector-icons').MaterialCommunityIcons.glyphMap;
}

export const PLAYER_CONTROL_META: Record<PlayerControlId, PlayerControlMeta> = {
  sleep: { id: 'sleep', title: 'Sleep timer', shortLabel: 'Sleep', label: 'Off', icon: 'timer-outline' },
  lock: { id: 'lock', title: 'Screen lock', shortLabel: 'Lock', label: 'Lock screen & gestures', icon: 'hand-back-left-outline' },
  cast: { id: 'cast', title: 'Google Cast', shortLabel: 'Cast', label: 'Cast to device', icon: 'cast' },
  audio: { id: 'audio', title: 'Audio', shortLabel: 'Audio', label: 'Audio tracks & delay', icon: 'waveform' },
  subtitle: { id: 'subtitle', title: 'Subtitle', shortLabel: 'Subs', label: 'Subtitles, delay & style', icon: 'subtitles-outline' },
  speed: { id: 'speed', title: 'Playback speed', shortLabel: 'Speed', label: '1.00x', icon: 'speedometer' },
  pip: { id: 'pip', title: 'Picture-in-Picture', shortLabel: 'PiP', label: 'Pop-out player', icon: 'picture-in-picture-top-right-outline' },
  server: { id: 'server', title: 'Server & Quality', shortLabel: 'Server', label: 'Streams & resolution', icon: 'dns-outline' },
  resize: { id: 'resize', title: 'Aspect ratio', shortLabel: 'Fit', label: 'Contain', icon: 'aspect-ratio' },
  episodes: { id: 'episodes', title: 'Episodes', shortLabel: 'Episodes', label: 'Episode list', icon: 'playlist-play' },
  next: { id: 'next', title: 'Next episode', shortLabel: 'Next', label: 'Play next episode', icon: 'skip-next-outline' },
  settings: { id: 'settings', title: 'More settings', shortLabel: 'More', label: 'Open all player settings', icon: 'tune-variant' },
  decoder: { id: 'decoder', title: 'Video range', shortLabel: 'HDR', label: 'HDR / Video track info', icon: 'video-vintage' },
};

export const defaultPlayerControlLayout = (): PlayerControlLayout => ({
  top: ['decoder', 'sleep', 'lock', 'cast'],
  bottom: [
    'audio',
    'subtitle',
    'speed',
    'pip',
    'server',
    'resize',
    'episodes',
    'next',
  ],
  more: [],
});

export const getTopControlLimit = (width: number) =>
  MAX_TOP_CONTROLS;

export function normalizePlayerControlLayout(
  value: unknown,
  limit = MAX_TOP_CONTROLS,
): PlayerControlLayout {
  const defaults = defaultPlayerControlLayout();
  const candidate =
    value && typeof value === 'object'
      ? (value as Partial<PlayerControlLayout>)
      : defaults;
  const result: PlayerControlLayout = { top: [], bottom: [], more: [] };
  const seen = new Set<PlayerControlId>();

  const append = (id: unknown, bar: PlayerControlBar) => {
    if (
      !PLAYER_CONTROL_IDS.includes(id as PlayerControlId) ||
      seen.has(id as PlayerControlId)
    ) {
      return;
    }
    seen.add(id as PlayerControlId);
    result[bar === 'top' && result.top.length >= limit ? 'bottom' : bar].push(
      id as PlayerControlId,
    );
  };

  for (const bar of ['top', 'bottom', 'more'] as const) {
    const list = Array.isArray(candidate[bar]) ? candidate[bar]! : defaults[bar];
    for (const id of list) {
      append(id, bar);
    }
  }
  for (const bar of ['top', 'bottom', 'more'] as const) {
    for (const id of defaults[bar]) {
      append(id, bar);
    }
  }
  return pinSettingsControl(result);
}

export function movePlayerControl(
  layout: PlayerControlLayout,
  id: PlayerControlId,
  bar: PlayerControlBar,
  index: number,
  limit = MAX_TOP_CONTROLS,
): PlayerControlLayout {
  if (!PLAYER_CONTROL_IDS.includes(id) || (id === 'settings' && bar === 'more')) {
    return layout;
  }
  if (bar === 'top' && !layout.top.includes(id) && layout.top.length >= limit) {
    return layout;
  }
  const result: PlayerControlLayout = {
    top: layout.top.filter((item) => item !== id),
    bottom: layout.bottom.filter((item) => item !== id),
    more: layout.more.filter((item) => item !== id),
  };
  result[bar].splice(Math.max(0, Math.min(result[bar].length, index)), 0, id);
  return pinSettingsControl(result);
}

function pinSettingsControl(layout: PlayerControlLayout): PlayerControlLayout {
  // Remove settings control entirely to match Vega
  layout.top = layout.top.filter((id) => id !== 'settings');
  layout.bottom = layout.bottom.filter((id) => id !== 'settings');
  layout.more = layout.more.filter((id) => id !== 'settings');
  return layout;
}