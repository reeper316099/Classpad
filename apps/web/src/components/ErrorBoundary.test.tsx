// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeError } from '../lib/diagnostics.js';
import { useUi } from '../lib/store.js';
import { ErrorBoundary } from './ErrorBoundary.js';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('../lib/api.js', async (orig) => ({
  ...(await orig<typeof import('../lib/api.js')>()),
  ...api,
}));

let crash = true;
const Bomb = () => {
  if (crash) throw new Error('boom in render');
  return <p>all good</p>;
};

beforeEach(() => {
  crash = true;
  api.post.mockReset().mockResolvedValue(undefined);
  useUi.setState({ toasts: [] });
  // React logs the caught error to the console; keep the test output readable
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('shows a calm screen with what to do instead of a blank window', () => {
    render(
      <ErrorBoundary scope="screen">
        <Bomb />
      </ErrorBoundary>,
    );
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('This screen ran into a problem');
    expect(alert.textContent).toContain('your saved data was not changed');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy details' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go to the dashboard' })).toBeTruthy();
  });
  it('uses app wording at the top level', () => {
    render(
      <ErrorBoundary scope="app">
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Classpad ran into a problem');
  });
  it('writes the crash to the local log', async () => {
    render(
      <ErrorBoundary scope="screen">
        <Bomb />
      </ErrorBoundary>,
    );
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [path, body] = api.post.mock.calls[0]!;
    expect(path).toBe('/log');
    expect(body.level).toBe('error');
    expect(body.message).toContain('crash (screen)');
    expect(body.message).toContain('boom in render');
  });
  it('Try again recovers once the problem is gone', () => {
    render(
      <ErrorBoundary scope="screen">
        <Bomb />
      </ErrorBoundary>,
    );
    crash = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('all good')).toBeTruthy();
  });
  it('shows the crash again if Try again does not help', () => {
    render(
      <ErrorBoundary scope="screen">
        <Bomb />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('alert')).toBeTruthy();
  });
  it('gives a crashed screen a fresh try when the route changes', () => {
    const { rerender } = render(
      <ErrorBoundary scope="screen" resetKey="/notes">
        <Bomb />
      </ErrorBoundary>,
    );
    crash = false;
    rerender(
      <ErrorBoundary scope="screen" resetKey="/grades">
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText('all good')).toBeTruthy();
  });
  it('copies the details to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <ErrorBoundary scope="screen">
        <Bomb />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0]![0]).toContain('Error: boom in render');
  });
  it('does not touch children that do not crash', () => {
    crash = false;
    render(
      <ErrorBoundary scope="screen">
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText('all good')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe('describeError', () => {
  it('names the app, the error and where, and cuts long stacks', () => {
    const e = new Error('bad thing');
    e.stack = 'Error: bad thing\n' + Array.from({ length: 40 }, (_, i) => `  at f${i}`).join('\n');
    const text = describeError(e, { screen: '#/notes/abc', componentStack: '\n  in A\n  in B' });
    expect(text).toContain('Classpad');
    expect(text).toContain('Screen: #/notes/abc');
    expect(text).toContain('Error: bad thing');
    expect(text).toContain('at f11');
    expect(text).not.toContain('at f12');
    expect(text).toContain('in A');
  });
  it('copes with things that are not errors', () => {
    expect(describeError('just a string')).toContain('just a string');
  });
});
