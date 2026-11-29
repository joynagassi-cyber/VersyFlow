/** Les anciens compteurs d'accueil ont été retirés. Les états erreur/vide,
 * la reprise et le CTA sont testés au rendu dans editorial-screens.test.tsx.
 * Ces gardes empêchent de réintroduire des chiffres ou cadrans décoratifs. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const HOME = readFileSync(join(ROOT, 'app/(tabs)/index.tsx'), 'utf8');

describe('accueil — pas de compteurs de performance', () => {
  it('ne réintroduit pas de faux compteurs, flammes ou cadrans', () => {
    expect(HOME).not.toContain('home-stats');
    expect(HOME).not.toContain('FlameIcon');
    expect(HOME).not.toContain('strokeDasharray');
    expect(HOME).not.toContain('total ?? 0');
  });
  it('limite la liste récente à trois passages', () => {
    expect(HOME).toContain('records.slice(0, 3)');
  });
});

const CALENDAR = readFileSync(join(ROOT, 'app/review/calendar.tsx'), 'utf8');
const PROFILE = readFileSync(join(ROOT, 'src/components/profile/ProfileContent.tsx'), 'utf8');

describe('autres écrans à compteurs — même règle', () => {
  it('le calendrier de révision affiche « — » au lieu de zéro', () => {
    expect(CALENDAR).toContain("value: stats ? stats.streakCount : '—'");
    expect(CALENDAR).toContain("value: stats ? stats.totalVerses : '—'");
    expect(CALENDAR).not.toMatch(/value: `\$\{stats \? Math\.round/);
  });

  it('la bande de statistiques du profil ne formate pas un gabarit sans nombre', () => {
    // `formatProgressLabel(template, 0, locale)` écrivait « 0 verset mémorisé »
    // sous une valeur « — » : le libellé contredisait sa propre tuile.
    expect(PROFILE).toContain('? formatProgressLabel(');
    expect(PROFILE).not.toMatch(/formatProgressLabel\([\s\S]{0,80}\?\? 0/);
  });
});
