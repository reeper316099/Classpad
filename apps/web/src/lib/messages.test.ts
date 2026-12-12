import { describe, expect, it } from 'vitest';
import { ApiError } from './api.js';
import { friendlyError } from './messages.js';

const api = (status: number, code: string, message: string) => new ApiError(status, code, message);

describe('friendlyError', () => {
  it('keeps the server wording of validation problems and finishes the sentence', () => {
    expect(friendlyError(api(422, 'BAD_PATH', 'That folder does not exist'))).toBe(
      'That folder does not exist.',
    );
    expect(friendlyError(api(422, 'VALIDATION', 'end is before start'))).toBe(
      'End is before start.',
    );
  });
  it('gives a next step for the cases that have no useful wording', () => {
    expect(friendlyError(api(0, 'NETWORK', 'long dev hint'))).toMatch(/reopen Classpad/);
    expect(friendlyError(api(423, 'LOCKED', 'Classpad is locked'))).toMatch(/Unlock it/);
    expect(friendlyError(api(404, 'NOT_FOUND', 'import not found'))).toMatch(/no longer exists/);
    expect(friendlyError(api(413, 'TOO_LARGE', 'attachment exceeds 50 MB'))).toBe(
      'That file is over the 50 MB limit.',
    );
  });
  it('never shows an internal error or a raw exception', () => {
    for (const e of [
      api(500, 'INTERNAL', 'Invalid time value'),
      api(500, 'WHATEVER', 'panic: nil pointer'),
      new TypeError("Cannot read properties of undefined (reading 'x')"),
    ])
      expect(friendlyError(e)).toMatch(/did not expect/);
  });
  it('handles things that are not errors', () => {
    expect(friendlyError('nope')).toMatch(/did not expect/);
    expect(friendlyError(undefined)).toMatch(/did not expect/);
  });
});
