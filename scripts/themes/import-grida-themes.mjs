#!/usr/bin/env node
/**
 * Importe les 20 thèmes d'image officiels Grida (`gridaco/grida`, Apache-2.0)
 * en 60 variantes WebP vérifiées :
 *   - `{id}-landscape.webp` (1248 × 832, 3:2)
 *   - `{id}-portrait.webp`  (832 × 1248, 2:3)
 *   - `{id}-thumb.webp`     (320 × 213, vignette)
 * et met à jour `src/theme/grida-themes.generated.ts`.
 *
 * Modes :
 *   --staging <dir>   dossier contenant `{id}-{landscape,portrait}.{png,jpg,webp}`
 *   --check           vérifie la conformité disque <-> `grida-themes.generated.ts`
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRIDA_SCENES, GRIDA_SIZES } from './grida-scenes.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const has = (name) => args.includes(`--${name}`);

const staging = resolve(flag('staging', join(root, 'artifacts', 'grida-src')));
const publicDir = resolve(flag('public', join(root, 'public', 'themes')));
const generatedFile = resolve(
  flag('generated', join(root, 'src', 'theme', 'grida-themes.generated.ts')),
);
const checkOnly = has('check');
const SOURCE_EXT = ['png', 'jpg', 'jpeg', 'webp'];

function magickBin() {
  for (const bin of ['magick', 'convert']) {
    try {
      execFileSync(bin, ['-version'], { stdio: 'ignore' });
      return bin;
    } catch {
      /* suivant */
    }
  }
  return null;
}

const bin = magickBin();

function findSource(id, format) {
  if (!existsSync(staging)) return null;
  for (const ext of SOURCE_EXT) {
    const candidate = join(staging, `${id}-${format}.${ext}`);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function convert(src, dest, { width, height }) {
  mkdirSync(dirname(dest), { recursive: true });
  const resize = height ? `${width}x${height}^` : `${width}x`;
  const geom = height ? ['-gravity', 'center', '-extent', `${width}x${height}`] : [];
  execFileSync(
    bin,
    [
      src,
      '-auto-orient',
      '-filter',
      'Lanczos',
      '-resize',
      resize,
      ...geom,
      '-unsharp',
      '0x0.5+0.35+0.02',
      '-strip',
      '-quality',
      '86',
      dest,
    ],
    { stdio: 'ignore' },
  );
}

function scanDelivered(prevMap) {
  const delivered = [];
  for (const scene of GRIDA_SCENES) {
    const catDir = join(publicDir, scene.category);
    const land = join(catDir, `${scene.id}-landscape.webp`);
    const port = join(catDir, `${scene.id}-portrait.webp`);
    const thumb = join(catDir, `${scene.id}-thumb.webp`);
    if (existsSync(land) && existsSync(port) && existsSync(thumb)) {
      const prev = prevMap.get(scene.id);
      const mtime = new Date(
        Math.max(statSync(land).mtimeMs, statSync(port).mtimeMs),
      ).toISOString();
      delivered.push({
        id: scene.id,
        name: scene.name,
        category: scene.category,
        color: scene.color,
        motif: scene.motif,
        ext: 'webp',
        importedAt: prev ?? mtime,
      });
    }
  }
  return delivered;
}

function readPreviousTimestamps() {
  const map = new Map();
  if (!existsSync(generatedFile)) return map;
  const text = readFileSync(generatedFile, 'utf8');
  const re = /id:\s*'([^']+)'[\s\S]*?importedAt:\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(text))) map.set(m[1], m[2]);
  return map;
}

function renderGenerated(entries) {
  const body = entries
    .map(
      (e) => `  {
    id: '${e.id}',
    name: ${JSON.stringify(e.name)},
    category: '${e.category}',
    color: '${e.color}',
    motif: ${JSON.stringify(e.motif)},
    ext: '${e.ext}',
    importedAt: '${e.importedAt}',
  },`,
    )
    .join('\n');
  return `/**
 * GÉNÉRÉ — ne pas éditer à la main.
 *
 * Écrit par \`node scripts/themes/import-grida-themes.mjs\` à partir des
 * ressources officielles du dépôt \`gridaco/grida\` (Apache-2.0) livrées dans
 * \`public/themes/{grida-studio,grida-matieres}/\`.
 */

import type { PhotoThemeEntry } from './photo-themes-types';

export const GRIDA_THEMES: PhotoThemeEntry[] = [
${body}
];
`;
}

if (!checkOnly && existsSync(staging)) {
  if (!bin) {
    console.error('ImageMagick (magick/convert) requis pour convertir les sources.');
    process.exit(1);
  }
  let imported = 0;
  for (const scene of GRIDA_SCENES) {
    const srcLand = findSource(scene.id, 'landscape');
    const srcPort = findSource(scene.id, 'portrait');
    if (!srcLand || !srcPort) continue;
    const catDir = join(publicDir, scene.category);
    convert(srcLand, join(catDir, `${scene.id}-landscape.webp`), GRIDA_SIZES.landscape);
    convert(srcPort, join(catDir, `${scene.id}-portrait.webp`), GRIDA_SIZES.portrait);
    convert(srcLand, join(catDir, `${scene.id}-thumb.webp`), GRIDA_SIZES.thumb);
    imported += 1;
  }
  console.log(`[import-grida-themes] ${imported} thèmes Grida convertis en WebP.`);
}

const prev = readPreviousTimestamps();
const delivered = scanDelivered(prev);
const expected = renderGenerated(delivered);

if (checkOnly) {
  const current = existsSync(generatedFile) ? readFileSync(generatedFile, 'utf8') : '';
  if (current !== expected) {
    console.error('[import-grida-themes] grida-themes.generated.ts diverge du disque.');
    process.exit(1);
  }
  console.log(`[import-grida-themes] conforme (${delivered.length}/${GRIDA_SCENES.length}).`);
  process.exit(0);
}

writeFileSync(generatedFile, expected);
console.log(
  `[import-grida-themes] ${delivered.length}/${GRIDA_SCENES.length} thèmes enregistrés → src/theme/grida-themes.generated.ts`,
);
