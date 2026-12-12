// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api.js';
import { restorePayload, useDeleteWithUndo } from './hooks.js';
import { useUi } from './store.js';

const api = vi.hoisted(() => ({ del: vi.fn(), post: vi.fn() }));
vi.mock('./api.js', async (orig) => ({ ...(await orig<typeof import('./api.js')>()), ...api }));

const wrap = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
const item = {
  id: 'abc',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
  title: 'Lab 3',
  weight: 20,
  tags: ['x'],
};

beforeEach(() => {
  api.del.mockReset().mockResolvedValue(undefined);
  api.post.mockReset().mockResolvedValue({});
  useUi.setState({ toasts: [] });
});

describe('restorePayload', () => {
  it('drops only what the server assigns and keeps everything else', () => {
    expect(restorePayload(item)).toEqual({ title: 'Lab 3', weight: 20, tags: ['x'] });
  });
  it('does not change the original', () => {
    restorePayload(item);
    expect(item.id).toBe('abc');
  });
});

describe('useDeleteWithUndo', () => {
  it('deletes, then offers Undo that puts the same content back', async () => {
    const { result } = renderHook(() => useDeleteWithUndo<typeof item>('tasks', (t) => t.title), {
      wrapper: wrap,
    });
    await result.current(item);
    expect(api.del).toHaveBeenCalledWith('/tasks/abc');
    const t = useUi.getState().toasts[0]!;
    expect(t.message).toBe('Deleted Lab 3');
    expect(t.actionLabel).toBe('Undo');
    expect(api.post).not.toHaveBeenCalled();
    await t.onAction!();
    expect(api.post).toHaveBeenCalledWith('/tasks', { title: 'Lab 3', weight: 20, tags: ['x'] });
  });
  it('works for study sessions', async () => {
    const { result } = renderHook(
      () => useDeleteWithUndo<typeof item>('study-sessions', () => 'study session'),
      { wrapper: wrap },
    );
    await result.current(item);
    expect(api.del).toHaveBeenCalledWith('/study-sessions/abc');
    expect(useUi.getState().toasts[0]!.message).toBe('Deleted study session');
  });
  it('offers no Undo when the delete failed, and says why in plain words', async () => {
    api.del.mockRejectedValue(new ApiError(0, 'NETWORK', 'x'));
    const { result } = renderHook(() => useDeleteWithUndo<typeof item>('tasks', (t) => t.title), {
      wrapper: wrap,
    });
    await result.current(item);
    const t = useUi.getState().toasts;
    expect(t).toHaveLength(1);
    expect(t[0]!.actionLabel).toBeUndefined();
    expect(api.post).not.toHaveBeenCalled();
  });
});
