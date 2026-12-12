/**
 * Words the app says to the user, in one place so they stay consistent.
 *
 * Style guide (the short version; docs/DESIGN.md has the rest):
 * - "New" opens a dialog for a new thing ("New task"); "Add" puts something into a thing that exists
 *   ("Add study guide"). A dialog's confirm button repeats its verb ("Add task", "Delete class").
 * - Sentence case for every label, button and heading ("Add assignment", not "Add Assignment").
 * - Buttons are verbs. One verb per idea: **Delete** destroys data; **Remove** takes something out of
 *   a place without destroying it (a tag from a note, a file from a class list); **Clear** empties a field.
 * - An error says what happened and what to do next, in plain words. Never a raw exception, a code
 *   alone, or "Something went wrong".
 * - Be true: don't promise anything the app doesn't do (for example, never say "your data is safe"
 *   after an unknown error).
 */
import { ApiError } from './api.js';

const sentence = (s: string) => {
  const t = s.trim();
  if (!t) return t;
  const cap = t[0]!.toUpperCase() + t.slice(1);
  return /[.!?…]$/.test(cap) ? cap : `${cap}.`;
};

/**
 * What to show when something failed. The server's own messages are already written for people
 * (for example "That folder does not exist"), so they are kept and finished into a sentence; the
 * ones that are not (network, internal, missing) get a clear next step.
 */
export function friendlyError(e: unknown): string {
  if (!(e instanceof ApiError)) {
    const m = e instanceof Error ? e.message : '';
    const programmingError =
      e instanceof TypeError || e instanceof ReferenceError || e instanceof SyntaxError;
    return m && !programmingError && m.length < 160
      ? sentence(m)
      : 'Classpad ran into a problem it did not expect. Try again, and if it keeps happening, restart Classpad.';
  }
  switch (e.code) {
    case 'NETWORK':
      return 'Classpad cannot reach its built-in server. Quit and reopen Classpad.';
    case 'LOCKED':
      return 'Classpad is locked. Unlock it, then try again.';
    case 'NOT_FOUND':
      return 'That item no longer exists. It may have been deleted. Go back and refresh the list.';
    case 'UNAUTHORIZED':
    case 'BAD_HOST':
      return 'Classpad could not verify this request. Quit and reopen Classpad.';
    case 'TOO_LARGE':
      return sentence(
        e.message.includes('50 MB') ? 'That file is over the 50 MB limit' : e.message,
      );
    case 'INTERNAL':
      return 'Classpad ran into a problem it did not expect. Try again, and if it keeps happening, restart Classpad.';
    default:
      // BAD_INPUT, BAD_PATH, VALIDATION, BAD_PASSPHRASE, ALREADY_RUNNING, BAD_STUDY_GUIDE, ...
      return e.status >= 500
        ? 'Classpad ran into a problem it did not expect. Try again, and if it keeps happening, restart Classpad.'
        : sentence(e.message);
  }
}
