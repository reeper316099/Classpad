// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { confirmAction, useConfirmStore } from '../lib/confirm.js';
import { useUi } from '../lib/store.js';
import { ConfirmHost, ErrorState, IconButton, SkeletonRows, Toasts } from './ui.js';

// jsdom has no <dialog> behaviour: give it open/close the way a browser does
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(() => {
  cleanup();
  useConfirmStore.setState({ req: null });
  useUi.setState({ toasts: [] });
});

const ask = (destructive = true) =>
  confirmAction({
    title: 'Delete “Biology 101”?',
    message: '14 notes will be removed.',
    confirmLabel: 'Delete class',
    destructive,
  });

describe('confirmAction and ConfirmHost', () => {
  it('shows the thing, the consequence, and a button that repeats the verb', async () => {
    render(<ConfirmHost />);
    let answer: boolean | undefined;
    void act(() => void ask().then((a) => (answer = a)));
    expect(await screen.findByText('14 notes will be removed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete class' })).toBeTruthy();
    expect(answer).toBeUndefined();
  });
  it('resolves true on the confirm button and false on Cancel', async () => {
    render(<ConfirmHost />);
    const yes = ask();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete class' }));
    expect(await yes).toBe(true);
    const no = ask();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(await no).toBe(false);
  });
  it('resolves false on Escape', async () => {
    render(<ConfirmHost />);
    const p = ask();
    const dialog = await screen.findByRole('dialog', { hidden: true });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(await p).toBe(false);
  });
  it('focuses Cancel for a destructive dialog, so Enter cannot destroy anything', async () => {
    render(<ConfirmHost />);
    void ask(true);
    const cancel = await screen.findByRole('button', { name: 'Cancel' });
    expect(cancel.hasAttribute('data-autofocus')).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Delete class' }).hasAttribute('data-autofocus'),
    ).toBe(false);
  });
  it('focuses the confirm button when nothing is destroyed', async () => {
    render(<ConfirmHost />);
    void ask(false);
    const ok = await screen.findByRole('button', { name: 'Delete class' });
    expect(ok.hasAttribute('data-autofocus')).toBe(true);
    expect(screen.getByRole('button', { name: 'Cancel' }).hasAttribute('data-autofocus')).toBe(
      false,
    );
  });
  it('answers an open question with false when another is asked', async () => {
    render(<ConfirmHost />);
    const first = ask();
    const second = confirmAction({ title: 'Other', message: 'm', confirmLabel: 'Go' });
    expect(await first).toBe(false);
    await userEvent.click(await screen.findByRole('button', { name: 'Go' }));
    expect(await second).toBe(true);
  });
  it('ignores a second answer', async () => {
    render(<ConfirmHost />);
    const p = ask();
    useConfirmStore.getState().settle(true);
    useConfirmStore.getState().settle(false);
    expect(await p).toBe(true);
  });
});

describe('ErrorState', () => {
  it('says what happened and offers only the actions it can do', () => {
    const { rerender } = render(<ErrorState message="Quit and reopen Classpad." />);
    expect(screen.getByRole('alert').textContent).toContain('Quit and reopen Classpad.');
    expect(screen.queryByRole('button')).toBeNull();
    const retry = vi.fn();
    rerender(<ErrorState message="x" onRetry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });
  it('copies details locally and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<ErrorState message="x" details="NETWORK 0" />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('NETWORK 0'));
    await waitFor(() => expect(useUi.getState().toasts[0]?.message).toBe('Details copied'));
  });
});

describe('IconButton', () => {
  it('uses one label for the accessible name and the tooltip', () => {
    render(<IconButton label="Delete Lab 3" icon="trash" />);
    const b = screen.getByRole('button', { name: 'Delete Lab 3' });
    expect(b.getAttribute('title')).toBe('Delete Lab 3');
  });
});

describe('Toasts and skeletons', () => {
  it('announces errors as alerts and keeps plain toasts polite', () => {
    render(
      <Toasts
        toasts={[
          { id: 1, message: 'Saved', kind: 'success' },
          { id: 2, message: 'Could not save.', kind: 'error' },
        ]}
        dismiss={() => undefined}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Could not save.');
  });
  it('shows a loading status with the number of rows asked for', () => {
    const { container } = render(<SkeletonRows rows={4} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(container.querySelectorAll('.skeleton')).toHaveLength(4);
  });
});
