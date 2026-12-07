import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flattenNamespaces } from '../../../src/i18n/flatten-resources';
import { tw } from '../../../src/i18n/locales/tw';

describe('twi legacy Chichewa/Swahili/Zulu replacement provenance', () => {
  it('verifies SHA-256 bundle integrity, unreviewed honesty, and live tw.ts values across all 555 replaced keys', () => {
    const bundleRaw = readFileSync(
      'docs/i18n/machine-drafts/assistant-twi-legacy-reauthor-2026-11-29/tw.json',
      'utf8',
    );
    const bundle = JSON.parse(bundleRaw) as {
      locale: string;
      nativeReviewed: boolean;
      keyCount: number;
      translations: Record<string, string>;
    };
    const manifest = JSON.parse(
      readFileSync(
        'docs/i18n/machine-drafts/integrations/assistant-twi-legacy-reauthor-2026-11-29.json',
        'utf8',
      ),
    ) as {
      locale: string;
      bundleSha256: string;
      nativeReviewed: boolean;
      totalKeysReplaced: number;
      entries: { key: string; before: string; after: string; nativeReviewed: boolean }[];
    };

    const actualSha = createHash('sha256').update(bundleRaw).digest('hex');
    expect(actualSha).toBe(manifest.bundleSha256);
    expect(bundle.locale).toBe('tw');
    expect(manifest.locale).toBe('tw');
    expect(bundle.nativeReviewed).toBe(false);
    expect(manifest.nativeReviewed).toBe(false);
    expect(bundle.keyCount).toBe(555);
    expect(manifest.totalKeysReplaced).toBe(555);
    expect(manifest.entries).toHaveLength(555);

    const namespaces = Object.keys(tw);
    const flatTw = flattenNamespaces(tw as Record<string, unknown>, namespaces);
    for (const entry of manifest.entries) {
      expect(entry.nativeReviewed).toBe(false);
      expect(entry.after).not.toBe(entry.before);
      expect(flatTw[entry.key]).toBe(entry.after);
    }
  });
});
