/**
 * Contrat des CHARGEMENTS et des ÉTATS VIDES.
 *
 * L'audit, en comptant : 6 écrans avaient déjà un squelette, mais 3 autres
 * affichaient encore une PHRASE à la place du contenu (« Chargement des
 * statistiques… »), posée dans une carte de la taille du vrai contenu. Le
 * résultat est le même à chaque fois : la page saute quand les données
 * arrivent, et rien ne dit qu'un chargement est en cours à un lecteur d'écran.
 *
 * Ce fichier verrouille la règle : pendant un chargement, l'écran garde la
 * forme du contenu (squelette) et l'annonce (`role="status"`) hors de la région
 * occupée (`aria-busy`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), 'utf8');

describe('chargements — la forme du contenu, pas une phrase', () => {
  it('les tableaux de bord premium chargent en squelette', () => {
    // La géométrie vit désormais dans le fichier de formes (`ScreenSkeletons`),
    // l'écran ne fait que la monter : le test vérifie les deux, sinon on
    // pourrait casser la grille sans qu'aucune assertion ne bouge.
    const progress = read('app/(tabs)/progress.tsx');
    const shapes = read('src/components/ui/ScreenSkeletons.tsx');
    expect(progress).toContain('<ProgressSkeleton');
    expect(shapes, 'le squelette garde la grille des tuiles').toContain('progress-stat-grid');
    expect(shapes, 'et celle des deux cartes').toContain('progress-detail-grid');
    expect(shapes, 'le chargement est annoncé').toMatch(/role="status"[\s\S]*?aria-live="polite"/);
    expect(shapes, 'l’annonce précède une région occupée décorative').toMatch(
      /role="status" aria-live="polite">[\s\S]{0,200}aria-busy="true">[\s\S]{0,80}aria-hidden="true"/,
    );
    expect(shapes, 'le libellé reste lisible par un lecteur d’écran').toContain('sr-only');
  });

  it('sépare les annonces live des régions occupées pour les états de chargement concernés', () => {
    const staticBoot = read('index.html');
    expect(staticBoot).toMatch(
      /class="boot-announcement" role="status" aria-live="polite">[\s\S]*?<\/p>\s*<div class="boot-content" aria-busy="true">/,
    );

    const appBoot = read('src/main.tsx');
    expect(appBoot).toMatch(
      /className="sr-only" role="status" aria-live="polite">[\s\S]*?<\/span>\s*<div aria-busy="true"/,
    );

    const profile = read('src/components/profile/ProfileContent.tsx');
    expect(profile).toMatch(
      /\{statsLoading && \(\s*<span className="sr-only" role="status" aria-live="polite">[\s\S]*?<\/span>\s*\)\s*\}\s*<div\s+className="grid grid-cols-2 gap-3 sm:grid-cols-4"[\s\S]*?aria-busy=\{statsLoading\}/,
    );

    const backup = read('app/settings/backup.tsx');
    expect(backup).toMatch(
      /<section className="space-y-4" aria-busy=\{busy\}>[\s\S]*?<\/section>\s*\{busy && \(\s*<p role="status"/,
    );

    const translations = read('app/settings/available-translations.tsx');
    expect(translations).toMatch(
      /<SkeletonRegion label=\{t\('common\.loading'\)\}>[\s\S]*?<Skeleton className="h-4 w-40" \/>[\s\S]*?<\/SkeletonRegion>/,
    );
  });

  it('aucun écran ne remplace son contenu par le seul mot « Chargement »', () => {
    // Un bouton peut afficher « Chargement… » pendant qu'il agit ; un ÉCRAN ne
    // le fait pas. On ne cherche donc que les nœuds racine de section.
    const offenders = [
      'app/(tabs)/progress.tsx',
      'app/family/leaderboard.tsx',
      'app/family/members.tsx',
      'app/memorization/flashcard.tsx',
      'app/analytics/dashboard.tsx',
    ].filter((path) =>
      /<section[^>]*role="status"[^>]*>\{t\('common\.loading|progress\.loading'\)\}<\/section>/.test(
        read(path),
      ),
    );
    expect(offenders).toEqual([]);
  });
});

describe('états vides — une seule primitive', () => {
  it('`EmptyState` porte un titre de niveau 2 et un rôle annoncé', () => {
    const text = read('src/components/ui/EmptyState.tsx');
    expect(text).toContain('role="status"');
    expect(text).toContain('empty-title');
    expect(text, 'le titre est un vrai titre').toMatch(/<h2|<h3/);
  });

  it('`LoadingBlock` annonce le chargement et son libellé', () => {
    const text = read('src/components/ui/Skeleton.tsx');
    expect(text).toMatch(/role="status"[\s\S]*?aria-live="polite"/);
    expect(text).toMatch(/<div aria-busy="true">\s*<div aria-hidden="true"/);
    expect(text).toContain('<SkeletonScreen />');
  });

  it('les surfaces de squelette viennent du thème, pas d’un gris figé', () => {
    const css = read('src/styles/globals.css');
    expect(css).toMatch(/\.skeleton\s*\{[^}]*var\(--tx/);
  });
});
