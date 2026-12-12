import { post } from './api.js';

/**
 * Local diagnostics. Entries go to the log file in the data folder (see internal/server/logfile.go)
 * and nowhere else. Send what went wrong (an error's name, message and where), never what the user
 * wrote: no note text, grades or file contents.
 */
export type LogLevel = 'error' | 'warn' | 'info';

/** Fire and forget: logging must never be the thing that breaks. */
export function logEvent(level: LogLevel, message: string): void {
  void post('/log', { level, message: message.slice(0, 20000) }).catch(() => undefined);
}

const firstLines = (s: string | undefined, n: number) =>
  (s ?? '').split('\n').slice(0, n).join('\n');

/** The text "Copy details" puts on the clipboard, and the log entry for a crash. */
export function describeError(
  error: unknown,
  opts: { componentStack?: string; screen?: string } = {},
): string {
  const e = error instanceof Error ? error : new Error(String(error));
  const app = window.classpad
    ? `Classpad ${window.classpad.version} (${window.classpad.platform})`
    : 'Classpad (browser)';
  return [
    app,
    new Date().toISOString(),
    `Screen: ${opts.screen ?? window.location.hash ?? ''}`,
    `${e.name}: ${e.message}`,
    firstLines(e.stack?.split('\n').slice(1).join('\n'), 12),
    opts.componentStack ? `In:${firstLines(opts.componentStack, 8)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

let installed = false;
/** Record errors that no screen caught (a failed promise, a script error). Once per page. */
export function installGlobalErrorLogging(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const seen = new Set<string>();
  const once = (text: string) => {
    if (seen.has(text) || seen.size > 50) return;
    seen.add(text);
    logEvent('error', text);
  };
  window.addEventListener('error', (ev) => {
    if (ev.error) once(describeError(ev.error));
  });
  window.addEventListener('unhandledrejection', (ev) => once(describeError(ev.reason)));
}
