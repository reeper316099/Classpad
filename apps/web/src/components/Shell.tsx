import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AboutDialog } from './About.js';
import { ErrorBoundary } from './ErrorBoundary.js';
import { RepairNotices } from './RepairNotices.js';
import { useDialogs } from '../lib/dialogs.js';
import { useSelectedSemester } from '../lib/hooks.js';
import { MODULES, isOn } from '../lib/modules.js';
import { applyAppearance, useUi } from '../lib/store.js';
import { useLockStatus } from './LockGate.js';
import { post } from '../lib/api.js';
import { useQueryClient } from '@tanstack/react-query';
import { CommandPalette } from './CommandPalette.js';
import { Dialogs } from './Dialogs.js';
import { QuickOpen } from './NoteDialogs.js';
import { Notifier } from './Notifier.js';
import { Icon, type IconName } from './Icon.js';
import { FloatingMenu, type MenuItem } from './Menu.js';
import { fmtDateRange } from '../lib/dates.js';
import { ConfirmHost, Dialog, Toasts } from './ui.js';

type NavItem = [to: string, label: string, icon: IconName];

// The sidebar groups what people do every day, then what belongs to a course. Optional modules
// follow in the Library group. (The native Go menu keeps its own order, so Cmd/Ctrl+1..8 still work.)
const DAILY: NavItem[] = [
  ['/', 'Dashboard', 'home'],
  ['/assignments', 'Assignments', 'assignments'],
  ['/planner', 'Planner', 'planner'],
  ['/notes', 'Notes', 'notes'],
];
const COURSES: NavItem[] = [
  ['/classes', 'Classes', 'classes'],
  ['/grades', 'Grades', 'grades'],
  ['/gpa', 'GPA', 'gpa'],
  ['/study', 'Study', 'study'],
];

/** The name of the current screen, for the breadcrumb in the top bar. */
const SECTION_TITLES: Record<string, string> = {
  '': 'Dashboard',
  classes: 'Classes',
  assignments: 'Assignments',
  notes: 'Notes',
  planner: 'Planner',
  study: 'Study',
  grades: 'Grades',
  gpa: 'GPA',
  import: 'Import & export',
  settings: 'Settings',
  journal: 'Journal',
  flashcards: 'Flashcards',
  dev: 'Components',
};

/** True in a window narrow enough that the sidebar is always an icon rail. */
function useNarrow(): boolean {
  const query = '(max-width: 860px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setNarrow(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

const MOD_KEY = /Mac|iPhone|iPad/.test(typeof navigator === 'undefined' ? '' : navigator.platform)
  ? '⌘'
  : 'Ctrl';

const SHORTCUTS: [string, string][] = [
  ['Ctrl/⌘ K', 'Command palette'],
  ['/', 'Search'],
  ['A', 'New assignment'],
  ['G', 'Grades'],
  ['N', 'New note'],
  ['Ctrl/⌘ P', 'Open a note by title'],
  ['T', 'New task'],
  ['?', 'This help'],
  ['Esc', 'Close dialogs'],
  ['/ in a note', 'Insert a block (heading, list, toggle, code…)'],
  ['Ctrl/⌘ B · I · E', 'Bold · italic · code, in a note'],
  ['Ctrl/⌘ K in a note', 'Make a link'],
  ['Ctrl/⌘ Alt 1 · 2 · 3', 'Heading 1 · 2 · 3'],
  ['Ctrl/⌘ Shift ↑ ↓', 'Move the block up or down'],
  ['Ctrl/⌘ D', 'Duplicate the block'],
  ['Ctrl/⌘ Enter', 'Check or uncheck a to-do'],
];

export function Shell() {
  const ui = useUi();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const section = pathname.split('/')[1] ?? '';
  const dialogs = useDialogs();
  const { semester, semesters } = useSelectedSemester();
  const qc = useQueryClient();
  const { data: lockStatus } = useLockStatus();
  useEffect(() => {
    applyAppearance(ui);
  }, [ui.theme, ui.accent, ui.density, ui.hideGrades, ui.hideJournal]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return; // the note editor already used this key (for example Ctrl/⌘ K inserts a link there)
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ui.setPalette(!useUi.getState().paletteOpen);
        return;
      }
      if (meta && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        dialogs.setQuickOpen(true);
        return;
      }
      if (meta || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return;
      const k = e.key;
      if (k === '/') {
        e.preventDefault();
        ui.setPalette(true);
      } else if (k === '?') ui.setHelp(true);
      else if (k.toLowerCase() === 'a') {
        e.preventDefault();
        dialogs.openAssignment();
      } else if (k.toLowerCase() === 'g') nav('/grades');
      else if (k.toLowerCase() === 'n') {
        e.preventDefault();
        dialogs.openNote();
      } else if (k.toLowerCase() === 't') {
        e.preventDefault();
        dialogs.openTask();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // native menu (desktop app) -> the same actions as the keyboard shortcuts
  useEffect(() => {
    const go: Record<string, string> = {
      'go-dashboard': '/',
      'go-classes': '/classes',
      'go-assignments': '/assignments',
      'go-notes': '/notes',
      'go-planner': '/planner',
      'go-study': '/study',
      'go-grades': '/grades',
      'go-gpa': '/gpa',
      settings: '/settings',
      import: '/import',
    };
    return window.classpad?.onMenu((a) => {
      if (go[a]) nav(go[a]!);
      else if (a === 'new-assignment') dialogs.openAssignment();
      else if (a === 'new-note') dialogs.openNote();
      else if (a === 'new-task') dialogs.openTask();
      else if (a === 'new-class') dialogs.openClass();
      else if (a === 'new-semester') dialogs.openSemester();
      else if (a === 'quick-open') dialogs.setQuickOpen(true);
      else if (a === 'palette') useUi.getState().setPalette(true);
      else if (a === 'help') useUi.getState().setHelp(true);
      else if (a === 'about') useUi.getState().setAbout(true);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const narrow = useNarrow();
  const rail = ui.sidebarCollapsed || narrow;
  const modNav: NavItem[] = MODULES.filter((m) => isOn(ui.modules, m.id)).map((m) => [
    m.custom ? `/${m.id}` : `/modules/${m.id}`,
    m.label,
    m.icon,
  ]);
  const inLibrary = modNav.some(([to]) => pathname === to || pathname.startsWith(`${to}/`));
  const libraryOpen = ui.libraryOpen || inLibrary || rail;
  const moduleId = section === 'modules' ? pathname.split('/')[2] : undefined;
  const title =
    (moduleId && MODULES.find((m) => m.id === moduleId)?.label) || SECTION_TITLES[section] || '';

  const [menu, setMenu] = useState<null | { kind: 'new' | 'view'; x: number; y: number }>(null);
  const newBtn = useRef<HTMLButtonElement>(null);
  const viewBtn = useRef<HTMLButtonElement>(null);
  const openMenu = (kind: 'new' | 'view', btn: HTMLButtonElement | null) => {
    const r = btn?.getBoundingClientRect();
    setMenu({ kind, x: Math.max(8, (r?.right ?? 240) - 240), y: (r?.bottom ?? 48) + 6 });
  };
  const closeMenu = () => {
    const kind = menu?.kind;
    setMenu(null);
    (kind === 'new' ? newBtn : viewBtn).current?.focus();
  };
  const newItems: MenuItem[] = [
    {
      id: 'n-asg',
      label: 'New assignment',
      shortcut: 'A',
      onSelect: () => dialogs.openAssignment(),
    },
    { id: 'n-task', label: 'New task', shortcut: 'T', onSelect: () => dialogs.openTask() },
    { id: 'n-note', label: 'New note', shortcut: 'N', onSelect: () => dialogs.openNote() },
    { id: 'n-class', label: 'New class', onSelect: () => dialogs.openClass() },
    { id: 'n-sem', label: 'New semester', onSelect: () => dialogs.openSemester() },
  ];
  const viewItems: MenuItem[] = [
    ...(['light', 'dark', 'system'] as const).map((t) => ({
      id: `t-${t}`,
      section: 'Theme',
      label: t === 'system' ? 'Match my computer' : t === 'light' ? 'Light' : 'Dark',
      checked: ui.theme === t,
      onSelect: () => ui.set({ theme: t }),
    })),
    ...(['comfortable', 'compact'] as const).map((d) => ({
      id: `d-${d}`,
      section: 'Density',
      label: d === 'compact' ? 'Compact' : 'Comfortable',
      checked: ui.density === d,
      onSelect: () => ui.set({ density: d }),
    })),
    {
      id: 'hide-grades',
      section: 'Privacy',
      label: 'Hide grades (screen sharing)',
      checked: ui.hideGrades,
      onSelect: () => ui.set({ hideGrades: !ui.hideGrades }),
    },
  ];

  const link = ([to, label, icon]: NavItem) => (
    <NavLink
      key={to}
      to={to}
      end={to === '/'}
      className={({ isActive }) => (isActive ? 'active' : '')}
      title={label}
    >
      <Icon name={icon} />
      <span className="lbl">{label}</span>
    </NavLink>
  );

  return (
    <div className="app" data-rail={rail ? 'on' : undefined}>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">
            <Icon name="sparkle" size={16} />
          </span>
          <span className="lbl">Classpad</span>
        </div>
        {semesters.length > 0 && (
          // a real <select> sits invisibly over the card: it keeps the native picker and keyboard behavior
          <label className="term" title={semester?.name}>
            <Icon name="planner" />
            <span className="term-text lbl">
              <span className="term-name">{semester?.name}</span>
              {semester?.start && semester.end && (
                <span className="term-dates">{fmtDateRange(semester.start, semester.end)}</span>
              )}
            </span>
            <Icon name="chevron-down" size={14} className="term-caret" />
            <select
              aria-label="Semester"
              value={semester?.id ?? ''}
              onChange={(e) => ui.set({ semesterId: e.target.value })}
            >
              {semesters.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <nav className="nav" aria-label="Main">
          <div className="nav-block">{DAILY.map(link)}</div>
          <div className="nav-block" role="group" aria-label="Courses">
            <div className="nav-group" aria-hidden="true">
              Courses
            </div>
            {COURSES.map(link)}
          </div>
          {modNav.length > 0 && (
            <div className="nav-block" role="group" aria-label="Library">
              {!rail && (
                <button
                  className="nav-group nav-group-btn"
                  aria-expanded={libraryOpen}
                  aria-controls="library-links"
                  onClick={() => ui.set({ libraryOpen: !ui.libraryOpen })}
                  disabled={inLibrary}
                >
                  Library
                  <Icon name="chevron-down" size={14} className="nav-group-caret" />
                </button>
              )}
              <div id="library-links" hidden={!libraryOpen}>
                {modNav.map(link)}
              </div>
            </div>
          )}
        </nav>
        <div className="sidebar-foot nav">
          {link(['/import', 'Import & export', 'import'])}
          {link(['/settings', 'Settings', 'settings'])}
          {!narrow && (
            <button
              className="nav-btn"
              onClick={() => ui.set({ sidebarCollapsed: !ui.sidebarCollapsed })}
              aria-pressed={ui.sidebarCollapsed}
              title={ui.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <Icon name="sidebar" />
              <span className="lbl">
                {ui.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              </span>
            </button>
          )}
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <nav className="crumb" aria-label="Breadcrumb">
            {semester && (
              <>
                <span className="crumb-parent">{semester.name}</span>
                <span aria-hidden="true">/</span>
              </>
            )}
            <span className="crumb-here" aria-current="page">
              {title}
            </span>
          </nav>
          <button
            className="search-btn"
            onClick={() => ui.setPalette(true)}
            aria-label="Open command palette"
          >
            <Icon name="search" />{' '}
            <span className="grow" style={{ textAlign: 'left' }}>
              Search or run a command
            </span>{' '}
            <kbd>{MOD_KEY} K</kbd>
          </button>
          <div className="topbar-actions">
            {lockStatus?.enabled && (
              <button
                className="btn"
                onClick={() =>
                  void post('/lock/lock').then(() => qc.invalidateQueries({ queryKey: ['lock'] }))
                }
                aria-label="Lock Classpad now"
              >
                <Icon name="lock" size={14} /> Lock
              </button>
            )}
            <button
              ref={newBtn}
              className="btn quiet"
              onClick={() => openMenu('new', newBtn.current)}
              aria-haspopup="menu"
              aria-expanded={menu?.kind === 'new'}
              title="Create something new"
            >
              <Icon name="plus" size={16} />
              New
              <Icon name="chevron-down" size={14} />
            </button>
            <button
              ref={viewBtn}
              className="btn ghost icon"
              onClick={() => openMenu('view', viewBtn.current)}
              aria-haspopup="menu"
              aria-expanded={menu?.kind === 'view'}
              aria-label="View options"
              title="View options: theme, density, privacy"
            >
              <Icon name="sliders" />
            </button>
          </div>
        </header>
        {menu && (
          <FloatingMenu
            at={{ x: menu.x, y: menu.y }}
            items={menu.kind === 'new' ? newItems : viewItems}
            onClose={closeMenu}
            label={menu.kind === 'new' ? 'Create' : 'View options'}
          />
        )}
        <RepairNotices />
        <main className="content" id="main" key={section}>
          <ErrorBoundary scope="screen" resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <CommandPalette />
      <Dialogs />
      <QuickOpen />
      <Notifier />
      <Dialog
        open={ui.helpOpen}
        onClose={() => ui.setHelp(false)}
        title="Keyboard shortcuts"
        width={460}
      >
        <div className="dlg-body">
          <dl className="kv">
            {SHORTCUTS.map(([k, d]) => [
              <dt key={k}>
                <kbd>{k}</kbd>
              </dt>,
              <dd key={d}>{d}</dd>,
            ])}
          </dl>
        </div>
      </Dialog>
      <Toasts toasts={ui.toasts} dismiss={ui.dismiss} />
      <ConfirmHost />
      <AboutDialog />
    </div>
  );
}
