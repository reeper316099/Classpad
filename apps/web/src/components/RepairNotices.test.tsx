// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RepairNoticesView, noticeTitle, type RepairNotice } from './RepairNotices.js';

afterEach(cleanup);

const n = (o: Partial<RepairNotice> = {}): RepairNotice => ({
  id: 'n1',
  kind: 'restored',
  file: 'data/semesters.json',
  message: '“semesters.json” was damaged, so Classpad restored it from its newest backup.',
  where: 'quarantine/x-semesters.json',
  at: '2026-12-12T03:18:42Z',
  ...o,
});

describe('RepairNoticesView', () => {
  it('shows nothing when nothing was repaired', () => {
    const { container } = render(<RepairNoticesView items={[]} onDismiss={() => undefined} />);
    expect(container.innerHTML).toBe('');
  });
  it('says what happened and where the damaged copy is, as an alert', () => {
    render(<RepairNoticesView items={[n()]} onDismiss={() => undefined} />);
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('A data file needed repair');
    expect(alert.textContent).toContain('restored it from its newest backup');
    expect(alert.textContent).toContain('quarantine/x-semesters.json');
  });
  it('lists every notice', () => {
    render(
      <RepairNoticesView
        items={[n(), n({ id: 'n2', kind: 'quarantined', message: 'Second file.', where: '' })]}
        onDismiss={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('2 data files needed attention');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
  it('dismisses, and offers the data folder only when there is a copy to look at', () => {
    const dismiss = vi.fn();
    const folder = vi.fn();
    const { rerender } = render(
      <RepairNoticesView items={[n()]} onDismiss={dismiss} onShowFolder={folder} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show data folder' }));
    expect(folder).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(dismiss).toHaveBeenCalledOnce();
    rerender(
      <RepairNoticesView items={[n({ where: '' })]} onDismiss={dismiss} onShowFolder={folder} />,
    );
    expect(screen.queryByRole('button', { name: 'Show data folder' })).toBeNull();
  });
  it('does not offer the folder where the app cannot open it', () => {
    render(<RepairNoticesView items={[n()]} onDismiss={() => undefined} />);
    expect(screen.queryByRole('button', { name: 'Show data folder' })).toBeNull();
  });
});

describe('noticeTitle', () => {
  it('counts files, and calls refused edits edits', () => {
    expect(noticeTitle([n()])).toBe('A data file needed repair');
    expect(noticeTitle([n(), n({ id: 'b' })])).toBe('2 data files needed attention');
    expect(noticeTitle([n({ kind: 'edit-refused' })])).toBe('An edit was ignored');
    expect(noticeTitle([n({ kind: 'edit-refused' }), n({ id: 'b', kind: 'edit-refused' })])).toBe(
      '2 edits were ignored',
    );
  });
});
