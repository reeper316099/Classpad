import { describe, expect, it } from 'vitest';
import base from '../styles/base.css?raw';
import components from '../styles/components.css?raw';

// Motion rules from the design brief: animate only transform and opacity (and colors), never
// layout, and every animation must be shut off for people who ask for reduced motion.
const sheets = { components, base };
const LAYOUT = /\b(width|height|top|left|right|bottom|margin|padding|inset|gap|flex|grid)\b/;

describe('motion', () => {
  it('reads the real stylesheets', () => {
    expect(components.length).toBeGreaterThan(10000);
    expect(base).toContain('prefers-reduced-motion');
  });

  it('never transitions a layout property', () => {
    for (const [name, css] of Object.entries(sheets)) {
      for (const m of css.matchAll(/transition(?:-property)?:([^;]+);/g)) {
        const value = m[1]!.replace(/var\([^)]*\)/g, '').replace(/cubic-bezier\([^)]*\)/g, '');
        // background-size is paint-only and is the one allowed exception (the checkbox tick)
        const props = value
          .split(',')
          .map((part) => part.trim().split(/\s+/)[0]!)
          .filter((p) => p !== 'background-size');
        expect(
          props.filter((p) => LAYOUT.test(p) || p === 'all'),
          `${name}: ${m[0]}`,
        ).toEqual([]);
      }
    }
  });

  it('never animates a layout property in a keyframe', () => {
    for (const m of components.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
      expect(m[2]!.match(LAYOUT), `@keyframes ${m[1]}`).toBeNull();
    }
  });

  it('switches all animation and transition off for reduced motion', () => {
    const block = base.slice(base.indexOf('prefers-reduced-motion'));
    expect(block).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(block).toMatch(/animation-delay:\s*0s\s*!important/);
    expect(block).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
  });
});
