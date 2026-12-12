import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { prefStorage } from './prefs.js';
import { setHour12Default } from './format.js';
import { DEFAULT_ACCENT, accentTokens } from './color.js';
import { DEFAULT_POMODORO, type PomodoroConfig } from './pomodoro.js';

export type Theme = 'system' | 'light' | 'dark';
export type Density = 'comfortable' | 'compact';

export interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** error and success toasts get an icon and a colored edge; plain ones stay neutral */
  kind?: 'info' | 'error' | 'success';
}

interface UiState {
  theme: Theme;
  accent: string;
  density: Density;
  hideGrades: boolean;
  /** The sidebar shows only icons (also happens on its own in a narrow window). */
  sidebarCollapsed: boolean;
  /** The Library group in the sidebar is open. */
  libraryOpen: boolean;
  semesterId: string | null;
  /** Which optional modules are switched on (the reading tracker is on by default). */
  modules: Record<string, boolean>;
  hideJournal: boolean;
  weekStart: 'mon' | 'sun';
  hour12: boolean;
  /** Minutes before a deadline at which to notify (empty = never). */
  notifyLeads: number[];
  pomodoro: PomodoroConfig;
  paletteOpen: boolean;
  helpOpen: boolean;
  aboutOpen: boolean;
  toasts: Toast[];
  set: (
    patch: Partial<
      Pick<
        UiState,
        | 'theme'
        | 'accent'
        | 'density'
        | 'hideGrades'
        | 'sidebarCollapsed'
        | 'libraryOpen'
        | 'semesterId'
        | 'weekStart'
        | 'hour12'
        | 'notifyLeads'
        | 'pomodoro'
        | 'modules'
        | 'hideJournal'
      >
    >,
  ) => void;
  setPalette: (open: boolean) => void;
  setHelp: (open: boolean) => void;
  setAbout: (open: boolean) => void;
  toast: (
    message: string,
    opts?: {
      actionLabel?: string;
      onAction?: () => void;
      ms?: number;
      kind?: Toast['kind'];
    },
  ) => void;
  dismiss: (id: number) => void;
}

let seq = 0;
export const useUi = create<UiState>()(
  persist(
    (set, get) => ({
      theme: 'system',
      accent: DEFAULT_ACCENT,
      density: 'comfortable',
      hideGrades: false,
      sidebarCollapsed: false,
      libraryOpen: true,
      semesterId: null,
      modules: { reading: true },
      hideJournal: true,
      weekStart: 'mon',
      hour12: true,
      notifyLeads: [],
      pomodoro: DEFAULT_POMODORO,
      paletteOpen: false,
      helpOpen: false,
      aboutOpen: false,
      toasts: [],
      set: (patch) => set(patch),
      setPalette: (paletteOpen) => set({ paletteOpen }),
      setHelp: (helpOpen) => set({ helpOpen }),
      setAbout: (aboutOpen) => set({ aboutOpen }),
      toast: (message, opts = {}) => {
        const id = ++seq;
        set({
          toasts: [
            ...get().toasts,
            {
              id,
              message,
              actionLabel: opts.actionLabel,
              onAction: opts.onAction,
              kind: opts.kind,
            },
          ],
        });
        // errors stay a little longer: they need reading, and often acting on
        const ms = opts.ms ?? (opts.onAction ? 8000 : opts.kind === 'error' ? 7000 : 3500);
        setTimeout(() => get().dismiss(id), ms);
      },
      dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
    }),
    {
      name: 'classpad-ui',
      // Kept in the data folder (see prefs.ts); hydrated once preferences are loaded.
      storage: createJSONStorage(() => prefStorage),
      skipHydration: true,
      partialize: (s) => ({
        theme: s.theme,
        accent: s.accent,
        density: s.density,
        hideGrades: s.hideGrades,
        sidebarCollapsed: s.sidebarCollapsed,
        libraryOpen: s.libraryOpen,
        semesterId: s.semesterId,
        modules: s.modules,
        hideJournal: s.hideJournal,
        weekStart: s.weekStart,
        hour12: s.hour12,
        notifyLeads: s.notifyLeads,
        pomodoro: s.pomodoro,
      }),
    },
  ),
);

/** Apply appearance settings to <html>. */
export function applyAppearance(
  s: Pick<UiState, 'theme' | 'accent' | 'density' | 'hideGrades' | 'hideJournal'>,
  root: HTMLElement = document.documentElement,
) {
  root.dataset.theme = s.theme;
  root.dataset.density = s.density;
  for (const [name, value] of Object.entries(accentTokens(s.accent)))
    root.style.setProperty(name, value);
  root.classList.toggle('hide-grades', s.hideGrades);
  root.classList.toggle('hide-journal', s.hideJournal);
}

setHour12Default(useUi.getState().hour12);
useUi.subscribe((s) => setHour12Default(s.hour12));
