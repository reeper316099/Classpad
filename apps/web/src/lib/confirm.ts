import { create } from 'zustand';

/** What a confirmation says. Name the thing and the consequence; the button repeats the verb. */
export interface ConfirmRequest {
  title: string;
  message: string;
  /** "Delete notes", not "OK" */
  confirmLabel: string;
  cancelLabel?: string;
  /** red button, and Cancel is the one focused so Enter cannot destroy anything */
  destructive?: boolean;
}

interface ConfirmState {
  req: (ConfirmRequest & { resolve: (ok: boolean) => void }) | null;
  /** close the open confirmation with this answer (a second call does nothing) */
  settle: (ok: boolean) => void;
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  req: null,
  settle: (ok) => {
    const cur = get().req;
    if (!cur) return;
    set({ req: null });
    cur.resolve(ok);
  },
}));

/**
 * Ask the user to confirm, in the app's own dialog instead of the system's.
 *
 *   if (!(await confirmAction({ title: 'Delete "Biology"?', message: '14 notes will be removed.',
 *     confirmLabel: 'Delete class', destructive: true }))) return;
 *
 * Resolves false for Cancel, Esc and clicking outside. Asking again while one is open answers the
 * first with false.
 */
export function confirmAction(req: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirmStore.getState().settle(false);
    useConfirmStore.setState({ req: { ...req, resolve } });
  });
}
