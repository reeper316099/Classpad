import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from '@tanstack/react-query';
import { Suspense, lazy, useEffect } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { LockGate, lockKey } from './components/LockGate.js';
import { Shell } from './components/Shell.js';
import { ApiError, eventsUrl } from './lib/api.js';
import { logEvent } from './lib/diagnostics.js';
import { refreshAll } from './lib/hooks.js';
import { useUi } from './lib/store.js';
import { AssignmentsPage } from './pages/Assignments.js';
import { ClassPage, ClassesPage } from './pages/Classes.js';
import { DashboardPage } from './pages/Dashboard.js';
import { FlashcardsPage } from './pages/Flashcards.js';
import { JournalPage } from './pages/Journal.js';
import { ModuleRoute } from './pages/Module.js';
import { GradesPage } from './pages/Grades.js';
import { ImportExportPage } from './pages/ImportExport.js';
import { NotesPage } from './pages/Notes.js';
import { PlannerPage } from './pages/Planner.js';
import { SettingsPage } from './pages/Settings.js';
import { friendlyError } from './lib/messages.js';

// the chart library is only needed on the GPA page
const StudyPage = lazy(() => import('./pages/Study.js').then((m) => ({ default: m.StudyPage })));
const GpaPage = lazy(() => import('./pages/Gpa.js').then((m) => ({ default: m.GpaPage })));

// Development only: a page that shows every shared component. The build flag is replaced by a constant,
// so a normal build drops this page and its stylesheet. See dev/ComponentGallery.tsx.
const Gallery =
  import.meta.env.VITE_COMPONENT_GALLERY === '1'
    ? lazy(() => import('./dev/ComponentGallery.js'))
    : null;

let lastError = { msg: '', at: 0 };
/** A failed request must never just look like "no data": tell the user once, with the reason. */
const client = new QueryClient({
  queryCache: new QueryCache({
    onError: (e) => {
      if (e instanceof ApiError && e.status === 423) {
        void client.invalidateQueries({ queryKey: lockKey });
        return;
      }
      logEvent(
        'error',
        `request failed: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`,
      );
      const msg = friendlyError(e);
      if (msg === lastError.msg && Date.now() - lastError.at < 15_000) return;
      lastError = { msg, at: Date.now() };
      useUi.getState().toast(msg, { ms: 8000, kind: 'error' });
    },
  }),
  defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false, retry: 1 } },
});

/** Refetch when files change on disk (hand edits, imports) or another window writes. */
function LiveUpdates() {
  const qc = useQueryClient();
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const changed = () => {
      clearTimeout(t);
      t = setTimeout(() => void refreshAll(qc), 150);
    };
    // the desktop app delivers changes as app events; a browser reads the /events stream
    const off = window.classpad?.onEvent?.(changed);
    if (off)
      return () => {
        clearTimeout(t);
        off();
      };
    if (typeof EventSource === 'undefined') return;
    const es = new EventSource(eventsUrl());
    es.onmessage = changed;
    return () => {
      clearTimeout(t);
      es.close();
    };
  }, [qc]);
  return null;
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <LockGate>
        <LiveUpdates />
        <HashRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<DashboardPage />} />
              <Route path="classes" element={<ClassesPage />} />
              <Route path="classes/:id/:tab?" element={<ClassPage />} />
              <Route path="assignments" element={<AssignmentsPage />} />
              <Route path="grades/:classId?" element={<GradesPage />} />
              <Route
                path="gpa"
                element={
                  <Suspense fallback={null}>
                    <GpaPage />
                  </Suspense>
                }
              />
              {Gallery && (
                <Route
                  path="dev/components"
                  element={
                    <Suspense fallback={null}>
                      <Gallery />
                    </Suspense>
                  }
                />
              )}
              <Route path="import" element={<ImportExportPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="notes/:id?" element={<NotesPage />} />
              <Route path="planner" element={<PlannerPage />} />
              <Route
                path="study"
                element={
                  <Suspense fallback={null}>
                    <StudyPage />
                  </Suspense>
                }
              />
              <Route path="modules/:id" element={<ModuleRoute />} />
              <Route path="journal" element={<JournalPage />} />
              <Route path="flashcards" element={<FlashcardsPage />} />
              <Route path="*" element={<DashboardPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </LockGate>
    </QueryClientProvider>
  );
}
