import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dz } from '../../../src/i18n/locales/dz';

const base = 'docs/i18n/machine-drafts/';
const raw = readFileSync(
  base + 'assistant-dzongkha-2026-11-25/dz.json',
  'utf8',
);
const bundle = JSON.parse(raw) as {
  nativeReviewed: boolean;
  entries: {
    key: string;
    source: string;
    translation: string;
    review: string;
  }[];
};
const report = JSON.parse(
  readFileSync(
    base + 'integrations/assistant-dzongkha-labels-2026-11-25.json',
    'utf8',
  ),
) as {
  nativeReviewed: boolean;
  total: number;
  locales: {
    bundleSha256: string;
    accepted: { key: string; translation: string; status: string }[];
    rejected: unknown[];
  }[];
};
const tokens = (text: string) =>
  [...text.matchAll(/{{[^}]+}}|(?<!{){[^{}]+}(?!})/g)]
    .map((match) => match[0])
    .sort();

describe('Dzongkha assistant label drafts — not native approval', () => {
  it('retains the exact bundle hash and explicit unreviewed provenance', () => {
    expect(bundle.nativeReviewed).toBe(false);
    expect(report.nativeReviewed).toBe(false);
    expect(report.total).toBe(719);
    expect(report.locales[0].bundleSha256).toBe(
      createHash('sha256').update(raw).digest('hex'),
    );
    expect(report.locales[0].rejected).toEqual([]);
    expect(report.locales[0].accepted).toHaveLength(719);
    for (const entry of report.locales[0].accepted)
      expect(entry.status, entry.key).toBe(
        'assistant-authored-native-review-pending',
      );
  });

  it('preserves interpolation and does not count English copies as Dzongkha', () => {
    expect(new Set(bundle.entries.map((entry) => entry.key)).size).toBe(719);
    for (const entry of bundle.entries) {
      expect(entry.review, entry.key).toBe('assistant-authored');
      expect(entry.translation.trim(), entry.key).not.toBe(entry.source.trim());
      expect(tokens(entry.translation), entry.key).toEqual(
        tokens(entry.source),
      );
      expect(entry.translation, entry.key).toMatch(/[\u0F00-\u0FFF]/);
    }
  });

  it('has each accepted value in the target resource itself, not English fallback', () => {
    const target = dz as unknown as Record<string, Record<string, string>>;
    for (const entry of report.locales[0].accepted) {
      const [namespace, ...key] = entry.key.split('.');
      expect(target[namespace]?.[key.join('.')], entry.key).toBe(
        entry.translation,
      );
    }
  });
});
