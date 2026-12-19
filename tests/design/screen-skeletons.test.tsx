/**
 * Squelettes d'écran — la forme, pas le remplissage.
 *
 * Ce que ces tests tiennent, et qu'aucun autre ne tenait : un squelette doit
 * occuper la MÊME boîte que le contenu qu'il remplace. Un bloc générique
 * « titre + deux cartes » centré dans la page est un aveu — il ne dit ni la
 * grille, ni le nombre de lignes, ni la hauteur des rangées, et le contenu
 * saute à l'arrivée.
 *
 * Deux familles de vérifications :
 *   1. la couverture — chaque écran qui charge monte SON squelette, et le bloc
 *      générique ne traîne plus dans `app/` ;
 *   2. la géométrie — les compteurs rendus correspondent au contenu réel
 *      (trois tuiles là où il y a trois tuiles, cinq versets là où il y a cinq
 *      versets), et tout le décor est `aria-hidden` avec une annonce réelle.
 */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  AnalyticsSkeleton,
  BibleExplorerSkeleton,
  BibleReaderSkeleton,
  FamilyLeaderboardSkeleton,
  FamilyMemberSkeleton,
  FamilyMembersSkeleton,
  FamilySelectProfileSkeleton,
  FlashcardSkeleton,
  HistorySkeleton,
  MemorizationSessionSkeleton,
  NotesSkeleton,
  ProgressSkeleton,
  ReviewQueueSkeleton,
  ReviewSessionSkeleton,
  ReviewSummarySkeleton,
  SemanticCommunitySkeleton,
  SemanticConceptSkeleton,
  SemanticIndexSkeleton,
  SemanticNodeSkeleton,
  SemanticReviewSkeleton,
  SemanticSuggestionsSkeleton,
  SemanticTagsSkeleton,
  SemanticTreeSkeleton,
  SemanticVerseSkeleton,
  TranslationTextSkeleton,
  WorkspaceSkeleton,
} from '@/components/ui/ScreenSkeletons';

const root = process.cwd();

const LAYOUT_SKELETONS = [
  ['File de révision', ReviewQueueSkeleton],
  ['Session de révision', ReviewSessionSkeleton],
  ['Résumé de révision', ReviewSummarySkeleton],
  ['Historique', HistorySkeleton],
  ['Communauté sémantique', SemanticCommunitySkeleton],
  ['Verset sémantique', SemanticVerseSkeleton],
  ['Classement famille', FamilyLeaderboardSkeleton],
  ['Membres famille', FamilyMembersSkeleton],
  ['Sélection de profil', FamilySelectProfileSkeleton],
  ['Fiche membre', FamilyMemberSkeleton],
  ['Session mémorisation', MemorizationSessionSkeleton],
  ['Atelier mémorisation', WorkspaceSkeleton],
  ['Flashcard', FlashcardSkeleton],
  ['Index sémantique', SemanticIndexSkeleton],
  ['Arbre sémantique', SemanticTreeSkeleton],
  ['Nœud sémantique', SemanticNodeSkeleton],
  ['Concept sémantique', SemanticConceptSkeleton],
  ['Tags sémantiques', SemanticTagsSkeleton],
  ['Suggestions sémantiques', SemanticSuggestionsSkeleton],
  ['Révision sémantique', SemanticReviewSkeleton],
] as const;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(root, dir))) {
    const rel = `${dir}/${entry}`;
    if (statSync(join(root, rel)).isDirectory()) {
      if (['node_modules', 'dist', 'www', '__dev'].includes(entry)) continue;
      walk(rel, out);
    } else if (/\.tsx?$/.test(entry)) {
      out.push(rel);
    }
  }
  return out;
}

const appFiles = walk('app');

/** Écrans qui possèdent une branche de chargement, et leur squelette. */
const COVERAGE: [string, string][] = [
  ['app/(tabs)/progress.tsx', 'ProgressSkeleton'],
  ['app/analytics/dashboard.tsx', 'AnalyticsSkeleton'],
  ['app/bible/explorer.tsx', 'BibleExplorerSkeleton'],
  ['app/bible/explorer.tsx', 'BibleReaderSkeleton'],
  ['app/comparison/translation.tsx', 'TranslationTextSkeleton'],
  ['app/family/leaderboard.tsx', 'FamilyLeaderboardSkeleton'],
  ['app/family/member.tsx', 'FamilyMemberSkeleton'],
  ['app/family/members.tsx', 'FamilyMembersSkeleton'],
  ['app/profile/select.tsx', 'FamilySelectProfileSkeleton'],
  ['app/memorization/flashcard.tsx', 'FlashcardSkeleton'],
  ['app/memorization/session.tsx', 'MemorizationSessionSkeleton'],
  ['app/memorization/workspace.tsx', 'WorkspaceSkeleton'],
  ['app/notes.tsx', 'NotesSkeleton'],
  ['app/review/History.tsx', 'HistorySkeleton'],
  ['app/review/queue.tsx', 'ReviewQueueSkeleton'],
  ['app/review/session.tsx', 'ReviewSessionSkeleton'],
  ['app/review/summary.tsx', 'ReviewSummarySkeleton'],
  ['app/semantic/community.tsx', 'SemanticCommunitySkeleton'],
  ['app/semantic/concept.tsx', 'SemanticConceptSkeleton'],
  ['app/semantic/index.tsx', 'SemanticIndexSkeleton'],
  ['app/semantic/node.tsx', 'SemanticNodeSkeleton'],
  ['app/semantic/review.tsx', 'SemanticReviewSkeleton'],
  ['app/semantic/suggestions.tsx', 'SemanticSuggestionsSkeleton'],
  ['app/semantic/tags.tsx', 'SemanticTagsSkeleton'],
  ['app/semantic/tree.tsx', 'SemanticTreeSkeleton'],
  ['app/semantic/verse.tsx', 'SemanticVerseSkeleton'],
];

describe('squelettes — couverture', () => {
  it('chaque écran qui charge monte le squelette de sa propre forme', () => {
    const missing = COVERAGE.filter(([path, name]) => {
      const text = readFileSync(join(root, path), 'utf8');
      return !text.includes('@/components/ui/ScreenSkeletons') || !text.includes(`<${name}`);
    }).map(([path, name]) => `${path} → ${name}`);
    expect(missing).toEqual([]);
  });

  it('le bloc de chargement générique ne traîne plus dans un écran', () => {
    const offenders = appFiles.filter((path) => {
      const text = readFileSync(join(root, path), 'utf8');
      // Les commentaires citent la classe historique ; seul le code compte.
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      return code.includes('<LoadingBlock') || code.includes('<SkeletonScreen');
    });
    expect(offenders).toEqual([]);
  });

  it('aucun écran ne redessine un squelette gris à la main', () => {
    // Le défaut est un ÉLÉMENT de chargement fabriqué sur place : le même
    // bloc porte `aria-busy` et sa propre texture (`bg-surface-tint` ou une
    // pulsation). Chercher les deux mots n'importe où dans le fichier
    // accusait tout écran qui a une pastille `bg-surface-tint` et un
    // `aria-busy` ailleurs — c'est-à-dire la moitié des écrans corrects.
    const offenders = appFiles.filter((path) => {
      const text = readFileSync(join(root, path), 'utf8');
      const code = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
      return [...code.matchAll(/<[a-z][^>]*>/g)].some((m) => {
        const tag = m[0];
        return (
          /aria-busy/.test(tag) &&
          /(bg-surface-tint|animate-pulse)/.test(tag) &&
          !/className="[^"]*\bskeleton\b/.test(tag)
        );
      });
    });
    expect(offenders).toEqual([]);
  });

  it('le balayage reste unique — pas d’animation d’opacité dans les écrans', () => {
    // Les commentaires racontent l'ancienne recette ; seul le code compte.
    const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const offenders = appFiles
      .concat(walk('src/components'))
      .filter((path) => code(readFileSync(join(root, path), 'utf8')).includes('animate-pulse'));
    expect(offenders).toEqual([]);
  });
});

describe('squelettes — géométrie', () => {
  const blocks = (container: HTMLElement) => container.querySelectorAll('.skeleton');

  it('l’explorateur Bible garde des rangées simples, alignées comme les livres réels', () => {
    const books = render(<BibleExplorerSkeleton label="Chargement des livres…" layout="books" />);
    const sections = books.container.querySelectorAll('[data-loading-boundary="inline"] section');
    const rows = books.container.querySelectorAll(
      '[data-loading-boundary="inline"] .border-b.py-4',
    );
    expect(sections).toHaveLength(2);
    expect(rows).toHaveLength(7);
    expect(books.container.querySelectorAll('.bg-surface, .shadow-sm, .rounded-xl')).toHaveLength(
      0,
    );
    expect(sections[0]?.querySelector('h2')).not.toBeNull();
    expect(sections[0]?.querySelector('.h-4.w-4')?.className).toContain('rounded-[4px]');
    // Une rangée de squelette est décorative : ce n'est jamais une commande
    // réelle, donc pas un <button> annoncé « bouton » sans nom.
    expect(rows[0]?.tagName).toBe('DIV');
    expect(rows[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(rows[0]?.closest('[inert]')).not.toBeNull();
    expect(rows[0]?.querySelectorAll('.skeleton')).toHaveLength(3);
    expect(rows[0]?.querySelector('.h-5.w-5')?.className).toContain('rounded-[4px]');
    expect(books.container.querySelector('[role="status"]')?.textContent).toBe(
      'Chargement des livres…',
    );
    books.unmount();

    const inlineBooks = render(
      <BibleExplorerSkeleton label="Chargement des livres…" layout="books" announce={false} />,
    );
    expect(inlineBooks.container.querySelector('[role="status"]')).toBeNull();
    expect(inlineBooks.container.querySelector('[aria-busy="true"]')).not.toBeNull();
    inlineBooks.unmount();

    const chapters = render(
      <BibleExplorerSkeleton label="Chargement des chapitres…" layout="chapters" />,
    );
    expect(chapters.container.querySelectorAll('.grid.grid-cols-5 > div').length).toBe(25);
    expect(chapters.container.querySelector('[data-loading-boundary="inline"]')).not.toBeNull();
    const chapterStatus = chapters.container.querySelector('[role="status"]');
    const chapterBusy = chapters.container.querySelector('[aria-busy="true"]');
    expect(chapterStatus?.getAttribute('aria-live')).toBe('polite');
    expect(chapterStatus?.hasAttribute('aria-busy')).toBe(false);
    expect(chapterStatus?.parentElement).toBe(chapterBusy?.parentElement);
  });

  it('annonce le chargement, masque le décor', () => {
    const { container } = render(<SemanticTagsSkeleton label="Chargement…" />);
    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.hasAttribute('aria-busy')).toBe(false);
    const busy = container.querySelector('[aria-busy="true"]');
    expect(status?.parentElement).toBe(busy?.parentElement);
    expect(screen.getByText('Chargement…').className).toContain('sr-only');
    // Tout ce qui est dessiné est décoratif.
    const decorations = container.querySelectorAll('[aria-hidden="true"]');
    expect(decorations.length).toBeGreaterThan(0);
    blocks(container).forEach((block) => {
      expect(block.closest('[aria-hidden="true"]')).not.toBeNull();
    });
  });

  it('une liste de tags montre six rangées, pas un bloc', () => {
    const { container } = render(<SemanticTagsSkeleton label="…" />);
    // Chaque rangée réelle est une carte `g2` avec un avatar.
    const rows = container.querySelectorAll('.g2.p-0');
    expect(rows.length).toBe(6);
    rows.forEach((row) => {
      expect(row.querySelector('.skeleton')).not.toBeNull();
    });
  });

  it('un arbre montre ses trois tuiles de synthèse', () => {
    const { container } = render(<SemanticTreeSkeleton label="…" />);
    const grid = container.querySelector('.grid.grid-cols-3');
    expect(grid?.children.length).toBe(3);
  });

  it('l’index sémantique garde ses trois rubriques', () => {
    const { container } = render(<SemanticIndexSkeleton label="…" />);
    expect(container.querySelectorAll('section').length).toBe(3);
  });

  it('la révision d’une branche garde ses rangées séparées', () => {
    const { container } = render(<SemanticReviewSkeleton label="…" />);
    expect(container.querySelectorAll('.divide-y > div').length).toBe(6);
  });

  it('le lecteur garde le livre et le chapitre réels au-dessus du texte attendu', () => {
    const { container, getByText } = render(
      <BibleReaderSkeleton
        label="Ouverture de Genèse 3…"
        bookName="Genèse"
        chapter={3}
        translation="LSG"
      />,
    );
    expect(getByText('Genèse')).toBeTruthy();
    expect(container.querySelector('.chapter-number')?.textContent).toBe('3');
    expect(container.querySelectorAll('.verse-text-skeleton-line').length).toBeGreaterThanOrEqual(
      9,
    );
    expect(container.querySelector('.bible-card,.reading-card')).toBeNull();
    expect(container.querySelector('.chapter-numeral')).toBeNull();
  });

  it('le lecteur réserve davantage de paragraphes pour les blocs sans ajouter une carte', () => {
    const { container } = render(<BibleReaderSkeleton label="…" layout="blocks" />);
    expect(container.querySelectorAll('.verse-text-skeleton-paragraph')).toHaveLength(4);
    expect(container.querySelector('.bible-card,.reading-card')).toBeNull();
  });

  it('la file de révision garde ses pastilles et ses deux sections', () => {
    const { container } = render(<ReviewQueueSkeleton label="…" />);
    expect(container.querySelectorAll('section').length).toBe(2);
    expect(container.querySelectorAll('.rounded-full').length).toBeGreaterThanOrEqual(3);
  });

  it('la file utilise le flux Flexbox sans positionnement ni marge négative', () => {
    const { container } = render(<ReviewQueueSkeleton label="…" />);
    const classes = Array.from(container.querySelectorAll('[class]'))
      .map((element) => element.getAttribute('class') ?? '')
      .join(' ');
    expect(classes).not.toMatch(/\b(?:absolute|fixed|sticky)\b/);
    expect(classes).not.toMatch(/\b-m[trblxy]-/);
    expect(classes).toMatch(/flex/);
  });

  it('la session de révision garde sa barre et ses mots masqués', () => {
    const { container } = render(<ReviewSessionSkeleton label="…" />);
    expect(container.querySelectorAll('.rounded-full').length).toBeGreaterThanOrEqual(9);
    expect(container.querySelectorAll('.flex.flex-wrap.justify-center.gap-2 > *').length).toBe(9);
  });

  it('la session utilise le flux Flexbox sans positionnement ni marge négative', () => {
    const { container } = render(<ReviewSessionSkeleton label="…" />);
    const classes = Array.from(container.querySelectorAll('[class]'))
      .map((element) => element.getAttribute('class') ?? '')
      .join(' ');
    expect(classes).not.toMatch(/\b(?:absolute|fixed|sticky)\b/);
    expect(classes).not.toMatch(/\b-m[trblxy]-/);
    expect(classes).toMatch(/flex/);
  });

  it('le résumé garde ses trois mesures de parcours et ses deux actions', () => {
    const { container } = render(<ReviewSummarySkeleton label="…" />);
    expect(container.querySelectorAll('dl > div')).toHaveLength(3);
    expect(container.querySelectorAll('dl > div .skeleton')).toHaveLength(6);
    expect(container.querySelectorAll('.flex.flex-col.gap-3 > .skeleton')).toHaveLength(2);
  });

  it('l’historique garde sa synthèse (trois mesures) et sa chronologie', () => {
    const { container } = render(<HistorySkeleton label="…" />);
    expect(container.querySelectorAll('.grid.grid-cols-3 > *').length).toBe(3);
    // Trois fiches de la chronologie, chacune avec sa pastille de note.
    expect(container.querySelectorAll('.rounded-2xl.bg-surface').length).toBe(3);
    expect(container.querySelectorAll('.border-s-2 > div').length).toBe(3);
    // Filtre par verset : « Tous les versets » + trois puces.
    expect(container.querySelectorAll('.flex.flex-wrap.gap-2 > .rounded-full').length).toBe(4);
  });

  it('les membres gardent une ligne par personne', () => {
    const { container } = render(<FamilyMembersSkeleton label="…" />);
    // MemberRow par défaut : avatar 40 px, ligne plus haute que 44 px.
    expect(container.querySelectorAll('.h-10.w-10').length).toBe(5);
    const rows = Array.from(container.querySelectorAll('li')).filter((node) =>
      node.className.includes('min-h-[52px]'),
    );
    expect(rows.length).toBe(5);
  });

  it('le classement garde ses lignes et leurs barres', () => {
    const { container } = render(<FamilyLeaderboardSkeleton label="…" />);
    // RankBadge h-7 w-7 + avatar 36 px + ProgressBar track h-2.
    expect(container.querySelectorAll('.h-7.w-7').length).toBe(6);
    expect(container.querySelectorAll('.h-9.w-9').length).toBe(6);
    expect(container.querySelectorAll('.h-2.overflow-hidden').length).toBe(6);
    // Le segmenté est TOUJOURS monté : le squelette ne le redessine pas.
    expect(container.querySelectorAll('.h-10.w-56').length).toBe(0);
  });

  it('la mémorisation garde la carte de verset et ses deux commandes', () => {
    const { container } = render(<MemorizationSessionSkeleton label="…" />);
    expect(container.querySelectorAll('.g2').length).toBe(1);
    expect(container.querySelectorAll('.rounded-full').length).toBeGreaterThanOrEqual(2);
  });

  it('l’atelier reprend Révéler sans redessiner l’en-tête ou les cinq modes montés', () => {
    const { container } = render(<WorkspaceSkeleton label="…" />);
    expect(container.querySelectorAll('.mem4-seg > .skeleton')).toHaveLength(3);
    expect(container.querySelectorAll('.mem4-card .mem4-meta .skeleton')).toHaveLength(2);
    expect(container.querySelectorAll('.mem4-ver > .flex')).toHaveLength(2);
    expect(container.querySelectorAll('.mem4-ver .skeleton')).toHaveLength(7);
    expect(container.querySelectorAll('.mem4-dk > .skeleton')).toHaveLength(3);
    expect(container.querySelector('.mem4-tabs')).toBeNull();
    expect(container.querySelector('.mem4-hd')).toBeNull();
  });

  it('la flashcard garde la boîte de la carte', () => {
    const { container } = render(<FlashcardSkeleton label="…" />);
    const boxes = Array.from(container.querySelectorAll('div')).filter((node) =>
      node.className.includes('380px'),
    );
    // Deux lames derrière + la carte active : trois boîtes identiques.
    expect(boxes.length).toBe(3);
    expect(container.querySelectorAll('.g1').length).toBe(2);
    expect(container.querySelectorAll('.rounded-2xl').length).toBe(2);
  });

  it('la fiche membre garde l’en-tête 56 px et ses deux grilles de tuiles', () => {
    const { container } = render(<FamilyMemberSkeleton label="…" />);
    expect(container.querySelector('.h-14.w-14')).not.toBeNull();
    expect(container.querySelectorAll('.grid.grid-cols-3').length).toBe(2);
    expect(container.querySelectorAll('.rounded-xl.bg-surface-tint').length).toBe(6);
    expect(container.querySelectorAll('.divide-y > div').length).toBe(3);
  });

  it('les notes gardent deux groupes', () => {
    const { container } = render(<NotesSkeleton label="…" />);
    expect(container.querySelectorAll('.rounded-xl').length).toBe(6);
  });

  it('l’analytique garde sa carte de tête et son classement', () => {
    const { container } = render(<AnalyticsSkeleton label="…" />);
    expect(container.querySelectorAll('.col-span-2').length).toBe(1);
    expect(container.querySelectorAll('.rounded-3xl').length).toBeGreaterThanOrEqual(3);
  });

  it('la progression garde ses quatre mesures et ses deux grilles de détail', () => {
    const { container } = render(<ProgressSkeleton label="…" />);
    expect(container.querySelectorAll('.progress-stat').length).toBe(4);
    expect(container.querySelectorAll('.progress-detail-grid').length).toBe(2);
    // Les six cartes de graphiques appartiennent à StatsDashboard : le
    // squelette de l'onglet ne les pré-dessine PAS (double emploi).
    expect(container.querySelectorAll('.stat-card').length).toBe(0);
  });

  it('une traduction en cours affiche deux lignes de texte, pas un spinner', () => {
    const { container } = render(<TranslationTextSkeleton label="Chargement…" />);
    expect(blocks(container).length).toBe(2);
    expect(container.innerHTML).not.toContain('animate-spin');
  });

  it('le tableau de bord couvre ses six vignettes et ses trois cadres larges', () => {
    const dash = readFileSync(join(root, 'src/components/charts/StatsDashboard.tsx'), 'utf8');
    for (const ghost of [
      'WeekStripGhost',
      'RingGhost',
      'DotMatrixGhost',
      'GroupedBarsGhost',
      'StackedBarGhost',
    ]) {
      expect(dash).toContain(ghost);
    }
    // Les trois `wide` du tableau chargé (heatmap, courbe, série).
    expect(dash).toContain('index === 0 || index === 1 || index === 8');
    expect(dash).toContain('stat-card--wide-visual');
  });

  it('l’amorçage ne dessine plus de faux contenu avant de connaître l’écran', () => {
    const html = readFileSync(join(root, 'index.html'), 'utf8');
    const main = readFileSync(join(root, 'src/main.tsx'), 'utf8');
    expect(html).toMatch(/id="boot-splash"[^>]*>/);
    expect(html).toMatch(
      /class="boot-announcement" role="status" aria-live="polite">[\s\S]*?<\/p>\s*<div class="boot-content" aria-busy="true">/,
    );
    expect(html).not.toMatch(/id="boot-splash"[^>]*aria-busy/);
    expect(html).toContain('boot-wordmark');
    expect(html).not.toContain('bs-card');
    expect(html).not.toContain('bs-pill');
    expect(main).toContain('<Suspense fallback={<BootSplash />}>');
    expect(main).toMatch(
      /className="sr-only" role="status" aria-live="polite">[\s\S]*?<\/span>\s*<div aria-busy="true"/,
    );
    expect(main).not.toContain('<Suspense fallback={null}>');
  });

  it('les 20 écrans respectent le flux Flexbox/Grid sans positionnement ni marge négative', () => {
    const violations: string[] = [];
    for (const [name, ScreenSkeleton] of LAYOUT_SKELETONS) {
      const { container, unmount } = render(<ScreenSkeleton label="Chargement…" />);
      const classes = Array.from(container.querySelectorAll('[class]'))
        .map((element) => element.getAttribute('class') ?? '')
        .join(' ');
      if (/\b(?:absolute|fixed|sticky)\b|\b-m[trblxy]-|\bspace-[xy]-/.test(classes)) {
        violations.push(name);
      }
      unmount();
    }
    expect(LAYOUT_SKELETONS).toHaveLength(20);
    expect(violations).toEqual([]);
  });

  it('aucun squelette ne code une taille de police en dur', () => {
    const source = readFileSync(join(root, 'src/components/ui/ScreenSkeletons.tsx'), 'utf8');
    expect(source).not.toMatch(/text-\[\d/);
  });

  it('le fichier des formes ne dépend d’aucun écran', () => {
    const source = readFileSync(join(root, 'src/components/ui/ScreenSkeletons.tsx'), 'utf8');
    expect(source).not.toMatch(/from '@\/app/);
    expect(relative(root, join(root, 'src/components/ui/ScreenSkeletons.tsx'))).toBe(
      'src/components/ui/ScreenSkeletons.tsx',
    );
  });
});
