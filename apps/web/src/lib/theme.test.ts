/** Contrast of the design tokens, read from the stylesheet itself, for both themes and every accent. */
import { describe, expect, it } from 'vitest';
import tokens from '../styles/tokens.css?raw';
import { ACCENTS, accentTokens, contrast, hexToRgb, rgbToHex } from './color.js';

const css = tokens.replace(/\/\*[\s\S]*?\*\//g, '');

/** The `--name: value;` pairs of the rule that starts with `selector {`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]),
  );
}

const light = block(':root');
const dark = { ...light, ...block(":root[data-theme='dark']") };

/** `color` painted at `share` opacity over `base`. */
const over = (color: string, share: number, base: string) => {
  const a = hexToRgb(color),
    b = hexToRgb(base);
  return rgbToHex(
    [0, 1, 2].map((i) => b[i]! + (a[i]! - b[i]!) * share) as [number, number, number],
  );
};

type Pair = [label: string, fg: string, bg: string, min: number];

function pairs(t: Record<string, string>, mode: 'light' | 'dark'): Pair[] {
  const v = (name: string) => t[`--${name}`]!;
  const grounds = ['bg', 'rail', 'surface', 'surface-2', 'surface-solid'];
  const out: Pair[] = [];
  for (const g of grounds) {
    out.push([`text on ${g}`, v('text'), v(g), 4.5]);
    out.push([`muted on ${g}`, v('text-muted'), v(g), 4.5]);
  }
  for (const g of ['bg', 'surface', 'surface-solid'])
    out.push([`control border on ${g}`, v('control-border'), v(g), 3]);
  out.push(['text on a solid danger button', v('on-danger'), v('danger'), 4.5]);
  for (const s of ['success', 'warning', 'danger', 'info']) {
    out.push([`${s} on surface`, v(s), v('surface'), 4.5]);
    out.push([`${s} badge`, v(s), over(v(s), 0.12, v('surface')), 4.5]);
  }
  out.push(['muted badge', v('text-muted'), over(v('text-muted'), 0.12, v('surface')), 4.5]);
  // workload heat cells
  for (const [s, share] of [
    ['warning', 0.2],
    ['warning', 0.45],
    ['danger', 0.55],
  ] as const)
    out.push([`text on heat ${s} ${share}`, v('text'), over(v(s), share, v('surface')), 4.5]);
  for (const { name, hex } of ACCENTS) {
    const a = accentTokens(hex);
    const link = a[`--accent-text-${mode}`]!;
    for (const g of grounds) out.push([`${name} link/focus on ${g}`, link, v(g), 4.5]);
    out.push([`${name} link on accent tint`, link, over(hex, 0.16, v('surface')), 4.5]);
    out.push([`${name} active nav item`, link, over(hex, 0.16, v('rail')), 4.5]);
    out.push([`${name} code on inset`, a[`--secondary-text-${mode}`]!, v('surface-2'), 4.5]);
    out.push([`${name} button text, start`, '#ffffff', a['--accent-fill']!, 4.5]);
    out.push([`${name} button text, end`, '#ffffff', a['--accent-fill-2']!, 4.5]);
    out.push([`${name} text on selected row`, v('text'), over(hex, 0.18, v('surface')), 4.5]);
  }
  return out;
}

describe('theme contrast', () => {
  it.each([
    ['light', light],
    ['dark', dark],
  ] as const)('%s theme meets WCAG AA', (mode, tokens) => {
    const failing = pairs(tokens, mode)
      .map(([label, fg, bg, min]) => ({ label, ratio: +contrast(fg, bg).toFixed(2), min }))
      .filter((p) => !(p.ratio >= p.min));
    expect(failing).toEqual([]);
  });

  it('uses the same dark values for "dark" and "system"', () => {
    const system = block(":root[data-theme='system']");
    expect(system).toEqual(block(":root[data-theme='dark']"));
  });

  it('ships first-paint defaults that match the default accent', () => {
    for (const [name, value] of Object.entries(accentTokens('#6366f1')))
      expect(light[name], name).toBe(value);
  });

  it('keeps any custom accent readable', () => {
    for (const hex of ['#ffffff', '#000000', '#ffff00', '#00ff00', '#808080']) {
      const a = accentTokens(hex);
      expect(contrast('#ffffff', a['--accent-fill']!), hex).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a['--accent-text-light']!, '#ffffff'), hex).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a['--accent-text-dark']!, '#141820'), hex).toBeGreaterThanOrEqual(4.5);
    }
  });
});
