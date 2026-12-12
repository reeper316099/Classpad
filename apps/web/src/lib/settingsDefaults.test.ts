import { describe, expect, it } from 'vitest';
import { GROUPS, isDefault, resetGroup, type SettingsGroup } from './settingsDefaults.js';
import { useUi } from './store.js';

const initial = () => useUi.getInitialState() as unknown as Record<string, unknown>;
const names = Object.keys(GROUPS) as SettingsGroup[];

describe('settings defaults', () => {
  it('match what the store starts with, so reset equals a fresh install', () => {
    for (const g of names)
      for (const [k, v] of Object.entries(GROUPS[g].defaults))
        expect([g, k, initial()[k]]).toEqual([g, k, v]);
  });
  it('covers each setting in only one group', () => {
    const all = names.flatMap((g) => Object.keys(GROUPS[g].defaults));
    expect(new Set(all).size).toBe(all.length);
  });
  it('resets one group and leaves every other setting alone', () => {
    useUi.setState(initial() as never);
    useUi.getState().set({ theme: 'dark', accent: '#ff0000', hour12: false, notifyLeads: [15] });
    resetGroup('appearance');
    const s = useUi.getState();
    expect([s.theme, s.accent, s.density]).toEqual([
      'system',
      GROUPS.appearance.defaults.accent,
      'comfortable',
    ]);
    expect(s.hour12).toBe(false);
    expect(s.notifyLeads).toEqual([15]);
  });
  it('undo puts the old values back', () => {
    useUi.setState(initial() as never);
    useUi.getState().set({ weekStart: 'sun', hour12: false });
    const undo = resetGroup('calendar');
    expect(useUi.getState().weekStart).toBe('mon');
    undo();
    expect([useUi.getState().weekStart, useUi.getState().hour12]).toEqual(['sun', false]);
  });
  it('a reset does not share objects with the defaults', () => {
    useUi.setState(initial() as never);
    resetGroup('pomodoro');
    useUi.getState().set({ pomodoro: { ...useUi.getState().pomodoro, focusMin: 99 } });
    expect(GROUPS.pomodoro.defaults.pomodoro.focusMin).not.toBe(99);
  });
  it('knows when a group is already at its defaults', () => {
    useUi.setState(initial() as never);
    expect(names.every((g) => isDefault(g))).toBe(true);
    useUi.getState().set({ hour12: false });
    expect(isDefault('calendar')).toBe(false);
    expect(isDefault('appearance')).toBe(true);
  });
});
