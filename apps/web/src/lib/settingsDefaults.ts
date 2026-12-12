import { DEFAULT_ACCENT } from './color.js';
import { DEFAULT_POMODORO } from './pomodoro.js';
import { useUi } from './store.js';

/**
 * The settings groups that can be put back to how Classpad ships. Only preferences: a reset never
 * touches classes, grades, notes or files. The values must match the store's own defaults; a test checks.
 */
export const GROUPS = {
  appearance: {
    label: 'Appearance',
    defaults: { theme: 'system', accent: DEFAULT_ACCENT, density: 'comfortable' },
  },
  calendar: {
    label: 'Calendar and time',
    defaults: { weekStart: 'mon', hour12: true },
  },
  reminders: {
    label: 'Reminders',
    defaults: { notifyLeads: [] as number[] },
  },
  pomodoro: {
    label: 'Pomodoro timer',
    defaults: { pomodoro: DEFAULT_POMODORO },
  },
} as const;

export type SettingsGroup = keyof typeof GROUPS;

const keys = (g: SettingsGroup) =>
  Object.keys(GROUPS[g].defaults) as (keyof typeof GROUPS.appearance.defaults)[];

/** True when every setting in the group already has its default value. */
export function isDefault(group: SettingsGroup, state = useUi.getState()): boolean {
  const d = GROUPS[group].defaults as Record<string, unknown>;
  return Object.keys(d).every(
    (k) =>
      JSON.stringify((state as unknown as Record<string, unknown>)[k]) === JSON.stringify(d[k]),
  );
}

/** Put a group back to its defaults. Returns a function that puts the old values back. */
export function resetGroup(group: SettingsGroup): () => void {
  const state = useUi.getState() as unknown as Record<string, unknown>;
  const before: Record<string, unknown> = {};
  for (const k of keys(group)) before[k as string] = state[k as string];
  useUi.getState().set(structuredClone(GROUPS[group].defaults) as never);
  return () => useUi.getState().set(before as never);
}
