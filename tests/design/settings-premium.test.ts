import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('Réglages premium', () => {
  const source = readFileSync('app/(tabs)/settings.tsx', 'utf8');
  it('conserve les trois sections et rend leur sélection accessible', () => {
    for (const id of ['data', 'params', 'profile'])
      expect(source).toContain(`id: '${id}'`);
    expect(source).toContain('aria-pressed={tab === d.id}');
    expect(source).not.toContain('<NavigationEditor');
    expect(source).toContain("navigate('/settings/navigation')");
    expect(source).toContain('settings.navigationSection');
    const hub = readFileSync('app/settings/index.tsx', 'utf8');
    expect(hub).toContain("to: '/settings/navigation'");
    const dedicated = readFileSync('app/settings/navigation.tsx', 'utf8');
    expect(dedicated).toContain('<NavigationEditor />');
    expect(source).not.toContain('<Switch');
    expect(source).toContain('<ProfileContent />');
    expect(source).not.toContain("navigate('/profile')");
    expect(source).not.toContain('function ProfileTab');
    const profile = readFileSync(
      'src/components/profile/ProfileContent.tsx',
      'utf8',
    );
    expect(profile).toContain('<ProfileCover');
    expect(readFileSync('app/profile/index.tsx', 'utf8')).toContain(
      '/tabs/settings?tab=profile',
    );
    for (const route of [
      '/profile/select',
      '/profile/create',
      '/settings/backup',
    ])
      expect(profile).toContain(route);
  });
  it('remplace le panneau flottant par un seul accès à l’éditeur', () => {
    const panel = readFileSync('src/components/ui/BackgroundPanel.tsx', 'utf8');
    expect(panel).toContain("navigate('/settings/appearance')");
    expect(panel).not.toContain('createPortal');
    expect(panel).toContain('<ThemeAppearanceIcon');
  });
  it('conserve les destinations et utilise les surfaces du contrat', () => {
    for (const route of [
      '/analytics/dashboard',
      '/tabs/progress',
      '/review/queue',
      '/settings/backup',
      '/review/history',
      '/collections',
      '/settings/session',
      '/settings/reminders',
    ])
      expect(source).toContain(route);
    // Un seul hub : l'onglet ne recopie plus apparence / confidentialité / à-propos,
    // il y renvoie en une ligne.
    expect(source).toContain("navigate('/settings')");
    expect(source).not.toContain("navigate('/settings/privacy')");
    expect(source).not.toContain("navigate('/settings/about')");
    expect(source).toContain('g1 tab-heading settings-heading');
    expect(source).toContain('g2 settings-data-card');
    expect(source).toContain('g2 settings-group-card');
    expect(source).not.toMatch(/className="glass/);
  });
});
