import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dz } from '../../../src/i18n/locales/dz';
import { flattenNamespaces } from '../../../src/i18n/flatten-resources';

interface DraftBundle {
  locale: string;
  nativeReviewed: boolean;
  count: number;
  entries: {
    key: string;
    source: string;
    translation: string;
    placeholders: string[];
    review: string;
    pluralStrategy?: string;
    translationInput?: string;
  }[];
}

const bundleFile =
  'docs/i18n/machine-drafts/assistant-dzongkha-completion-2026-11-29/dz.json';
const provenanceFile =
  'docs/i18n/machine-drafts/integrations/assistant-dzongkha-completion-2026-11-29.json';
const remainingFile = 'docs/i18n/machine-drafts/remaining/dz.json';

describe('Dzongkha structural completion bundle provenance', () => {
  const raw = readFileSync(bundleFile);
  const bundle = JSON.parse(raw.toString('utf8')) as DraftBundle;

  it('keeps explicit unreviewed assistant status and SHA-256 provenance', () => {
    const provenance = JSON.parse(readFileSync(provenanceFile, 'utf8')) as {
      status: string;
      nativeReviewed: boolean;
      locales: {
        locale: string;
        accepted: unknown[];
        rejected: unknown[];
        bundleSha256: string;
      }[];
    };
    expect(bundle.locale).toBe('dz');
    expect(bundle.nativeReviewed).toBe(false);
    expect(bundle.count).toBe(562);
    expect(bundle.entries).toHaveLength(562);
    expect(provenance.nativeReviewed).toBe(false);
    expect(provenance.locales).toHaveLength(1);
    expect(provenance.locales[0].locale).toBe('dz');
    expect(provenance.locales[0].accepted).toHaveLength(562);
    expect(provenance.locales[0].rejected).toEqual([]);
    expect(provenance.locales[0].bundleSha256).toBe(
      createHash('sha256').update(raw).digest('hex'),
    );

    const remaining = JSON.parse(readFileSync(remainingFile, 'utf8')) as {
      count: number;
      entries: unknown[];
    };
    expect(remaining.count).toBe(0);
    expect(remaining.entries).toEqual([]);
  });

  it('uses genuine Tibetan script for every Dzongkha entry and never copies English', () => {
    for (const entry of bundle.entries) {
      expect(entry.review).toBe('assistant-authored');
      expect(entry.translation, entry.key).not.toBe(entry.source);
      expect(entry.translation, entry.key).toMatch(/[\u0F00-\u0FFF]/);
    }
  });

  it('matches runtime Dzongkha resources across all 562 completed keys', () => {
    const namespaces = [
      ...new Set(bundle.entries.map((entry) => entry.key.split('.')[0])),
    ];
    const runtime = flattenNamespaces(dz, namespaces);
    for (const entry of bundle.entries) {
      expect(runtime[entry.key], entry.key).toBe(entry.translation);
    }
  });
});
