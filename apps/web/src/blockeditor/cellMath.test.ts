// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { splitCellMath, syncCellView } from './render.js';

describe('splitCellMath', () => {
  it('finds a formula between dollar signs', () => {
    expect(splitCellMath('$n$')).toEqual([{ text: 'n', formula: true }]);
  });
  it('keeps plain text around formulas, in order', () => {
    expect(splitCellMath('rate $x^2$ and $y$ done')).toEqual([
      { text: 'rate ', formula: false },
      { text: 'x^2', formula: true },
      { text: ' and ', formula: false },
      { text: 'y', formula: true },
      { text: ' done', formula: false },
    ]);
  });
  it('treats prices as text, not math', () => {
    expect(splitCellMath('costs $5 to $10')).toEqual([{ text: 'costs $5 to $10', formula: false }]);
    expect(splitCellMath('$5')).toEqual([{ text: '$5', formula: false }]);
  });
  it('does not match across spaces just inside the dollars', () => {
    expect(splitCellMath('$ n $').every((p) => !p.formula)).toBe(true);
  });
  it('keeps an escaped dollar inside a formula', () => {
    const r = splitCellMath('$a\\$b$');
    expect(r).toEqual([{ text: 'a\\$b', formula: true }]);
  });
  it('returns nothing for an empty cell', () => {
    expect(splitCellMath('')).toEqual([]);
  });
});

describe('syncCellView', () => {
  const cell = (value: string) => {
    const td = document.createElement('td');
    const input = document.createElement('input');
    input.value = value;
    const view = document.createElement('span');
    view.className = 'af-cell-view';
    td.append(input, view);
    syncCellView(input);
    return { input, view };
  };
  it('shows rendered math and marks the input', () => {
    const { input, view } = cell('$n$');
    expect(input.classList.contains('has-math')).toBe(true);
    expect(view.querySelector('.katex')).not.toBeNull();
    expect(view.textContent).not.toContain('$');
  });
  it('shows nothing for a plain cell, so nothing covers the text', () => {
    const { input, view } = cell('plain text');
    expect(input.classList.contains('has-math')).toBe(false);
    expect(view.childNodes).toHaveLength(0);
  });
  it('updates when the text changes', () => {
    const { input, view } = cell('$n$');
    input.value = 'no math now';
    syncCellView(input);
    expect(input.classList.contains('has-math')).toBe(false);
    expect(view.childNodes).toHaveLength(0);
    input.value = 'back $m$ again';
    syncCellView(input);
    expect(view.textContent).toContain('back ');
    expect(view.querySelector('.katex')).not.toBeNull();
  });
  it('keeps the plain words around a formula', () => {
    const { view } = cell('rate $x$ per day');
    expect(view.textContent).toContain('rate ');
    expect(view.textContent).toContain(' per day');
  });
  it('is harmless without a view element', () => {
    const input = document.createElement('input');
    input.value = '$n$';
    expect(() => syncCellView(input)).not.toThrow();
  });
});
