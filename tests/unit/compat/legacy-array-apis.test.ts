import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createUuid } from '@/lib/uuid';

const ROOT = resolve(__dirname, '../../..');
const SOURCE_DIRS = ['app', 'src'];
const FORBIDDEN_SORT = /\.toSorted\(/;
const FORBIDDEN_UUID = /crypto\.randomUUID\(/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      files.push(...walk(full));
    } else if (/\.(tsx?|jsx?)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

function offenders(pattern: RegExp, skip: string[] = []): string[] {
  return SOURCE_DIRS.flatMap((dir) => walk(join(ROOT, dir)))
    .filter((file) => !skip.includes(file.slice(ROOT.length + 1)))
    .filter((file) => pattern.test(readFileSync(file, 'utf8')))
    .map((file) => file.slice(ROOT.length + 1));
}

describe('browser compatibility', () => {
  it('does not use Array.prototype.toSorted, unsupported before Safari 16.4', () => {
    expect(offenders(FORBIDDEN_SORT)).toEqual([]);
  });

  it('does not call crypto.randomUUID directly, unavailable in insecure contexts', () => {
    expect(offenders(FORBIDDEN_UUID, ['src/lib/uuid.ts'])).toEqual([]);
  });

  it('creates a v4 UUID when crypto.randomUUID is unavailable', () => {
    const original = globalThis.crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        bytes.fill(7);
        return bytes;
      },
    });
    try {
      expect(createUuid()).toMatch(UUID_PATTERN);
    } finally {
      vi.stubGlobal('crypto', original);
    }
  });
});
