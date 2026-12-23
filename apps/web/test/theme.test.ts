import { equal } from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const css = new TextDecoder().decode(await readFile(new URL('../src/theme.css', import.meta.url)));

const channels = (name: string): number[] => {
  const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(css)?.[1];
  if (!hex) throw new Error(`--${name} is missing`);
  return [0, 2, 4].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
};

const luminance = (name: string): number => {
  const [red = 0, green = 0, blue = 0] = channels(name).map(value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (one: string, other: string): number => {
  const [lighter = 0, darker = 0] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
};

/** Every background with the colours of the text that stands on it. */
const TEXTS: Record<string, string[]> = {
  page: ['text', 'text-2', 'label', 'used-file', 'error'],
  panel: ['text', 'text-2', 'label', 'error', 'earlier', 'mistake', 'blunder'],
  raised: ['text', 'text-2', 'label', 'earlier', 'mistake', 'blunder'],
  'raised-hover': ['text'],
  selected: ['on-selected'],
  'low-time': ['on-selected'],
  primary: ['on-primary'],
  'primary-hover': ['on-primary'],
  'primary-off': ['on-primary-off'],
  alert: ['text'],
  'bar-dark': ['text'],
  'bar-light': ['on-selected'],
};

test('every text can be read on its background', () => {
  for (const [background, texts] of Object.entries(TEXTS)) {
    for (const text of texts) {
      const found = contrast(text, background);
      equal(found >= 4.5, true, `${text} on ${background}: ${found.toFixed(2)}`);
    }
  }
});
