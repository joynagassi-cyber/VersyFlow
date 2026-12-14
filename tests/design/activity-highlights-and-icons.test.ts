/**
 * « Mes highlights » se relit, et chaque destination garde son icône.
 *
 * Deux contrats, tenus par la source :
 *   A. la page Activités & Données montre les versets en citation (composant
 *      `HighlightQuote`), les quatre sections nommées, et le compteur reste
 *      affiché (`dataHighlightsCount`, dont dépend le test d'interpolation i18n) ;
 *   B. aucune icône ne désigne deux destinations : le rail, le menu, l'onglet
 *      Réglages et le hub `/settings` utilisent une icône propre par ligne.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/locales/en';

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('A — la page Activités & Données montre les versets surlignés', () => {
  const page = read('app/settings/data.tsx');

  it('rend les surlignages en citations, pas seulement un compteur', () => {
    expect(page).toContain('HighlightQuote');
    expect(page).toContain('useHighlightedVerses');
    // Le compteur reste présent : c'est la clé i18n testée ailleurs.
    expect(page).toContain("t('settings.dataHighlightsCount'");
  });

  it('sépare highlights, tags, collections et activités en sections nommées', () => {
    for (const heading of [
      'highlights-heading',
      'tags-heading',
      'collections-heading',
      'activities-heading',
    ]) {
      expect(page).toContain(`id="${heading}"`);
      expect(page).toContain(`aria-labelledby="${heading}"`);
    }
  });

  it('le tag n’est plus une simple ligne de lien : il montre ses versets', () => {
    expect(page).toContain('useMyConcepts');
    expect(page).toContain('formatVerseKey(key)');
    expect(page).toContain('/semantic/concept?conceptId=');
  });

  it('n’introduit aucune clé i18n absente du dictionnaire anglais', () => {
    // Le contrat de complétude exige chaque clé dans les 45 locales : une clé
    // ajoutée ici obligerait à traduire 45 fichiers. On réutilise l'existant.
    const sources = [page, read('src/components/settings/HighlightQuote.tsx')];
    const used = sources.flatMap((src) =>
      [...src.matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)].map((m) => m[1]),
    );
    const resolve = (obj: unknown, path: string): unknown =>
      path
        .split('.')
        .reduce<unknown>(
          (acc, step) =>
            acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[step] : undefined,
          obj,
        );
    const missing = [...new Set(used)].filter((key) => resolve(en, key) === undefined);
    expect(missing).toEqual([]);
  });

  it('n’invente pas de texte quand le chapitre manque : référence et lien restent', () => {
    const quote = read('src/components/settings/HighlightQuote.tsx');
    expect(quote).toContain('{verse.text && (');
  });

  it('la citation porte la teinte du surlignage et son nom, jamais la couleur seule', () => {
    const quote = read('src/components/settings/HighlightQuote.tsx');
    expect(quote).toContain('data-hl={verse.color}');
    expect(quote).toContain('hl-quote-swatch');
    expect(quote).toContain('highlightColorLabel');
    // La référence du verset est écrite, pas sous-entendue par la couleur.
    expect(quote).toContain('formatVerseKey(verse.key)');
  });

  it('affiche horodatage, traduction, retrait direct et chargement progressif', () => {
    const quote = read('src/components/settings/HighlightQuote.tsx');
    const hook = read('src/hooks/useHighlightedVerses.ts');
    expect(quote).toContain('<time dateTime={timestamp.iso}');
    expect(quote).toContain('translation.abbreviation');
    expect(quote).toContain('onRemove');
    expect(page).toContain('clearHighlight([v.storageKey])');
    expect(page).toContain('hasMore &&');
    expect(page).toContain('showMore}');
    expect(hook).toContain('HIGHLIGHT_PAGE_SIZE = 60');
    expect(hook).toContain('details[raw]?.translationId ?? activeTranslationId');
    expect(hook).toContain('hasMore: keys.length < orderedKeys.length');
  });

  it('liste les collections locales et ouvre la collection ciblée', () => {
    const hook = read('src/hooks/useLocalCollections.ts');
    const storage = read('src/services/collection-storage.ts');
    const route = read('app/collections/index.tsx');
    expect(page).toContain('useLocalCollections');
    expect(page).toContain('collections-heading');
    expect(page).toContain('/collections?collection=');
    expect(hook).toContain('COLLECTIONS_UPDATED_EVENT');
    expect(storage).toContain("'versyflow:collections'");
    expect(route).toContain("new URLSearchParams(location.search).get('collection')");
  });

  it('la barre verticale reprend --hl, avec un lavis pour la surface', () => {
    const css = read('src/styles/globals.css');
    expect(css).toContain('.hl-quote {');
    expect(css).toContain('border-inline-start: 4px solid var(--hl,var(--acc));');
    expect(css).toContain('var(--hl-wash,transparent)');
  });
});

describe('B — une icône par destination dans les réglages', () => {
  const tab = read('app/(tabs)/settings.tsx');
  const hub = read('app/settings/index.tsx');
  const rail = read('src/components/navigation/DesktopRail.tsx');
  const menu = read('src/components/navigation/HamburgerMenu.tsx');
  const pageIcon = read('src/components/navigation/PageIcon.tsx');

  it('« Réglages » porte l’engrenage partout (rail, menu, onglet mobile, hub)', () => {
    expect(rail).toContain('settings: Settings01Icon');
    expect(pageIcon).toContain('settings: Settings01Icon');
    expect(menu).toContain('<DuoIcon icon={Settings01Icon} size={20} />');
    expect(tab).toContain("t('settings.openHub', 'Ouvrir les réglages complets')");
    expect(tab).toMatch(
      /icon: <DuoIcon icon=\{Settings\} size=\{20\} \/>,\s*label: t\('settings\.openHub'/,
    );
  });

  it('les curseurs ne servent plus ni à la langue ni aux réglages', () => {
    for (const src of [tab, hub, rail, menu, pageIcon]) {
      expect(src).not.toContain('SlidersHorizontalIcon');
    }
  });

  it('chaque ligne de l’onglet a sa propre icône', () => {
    const icons = [...tab.matchAll(/icon: <DuoIcon icon=\{(\w+)\}/g)].map((m) => m[1]);
    expect(icons.length).toBeGreaterThanOrEqual(5);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('les quatre destinations du hub gardent une icône distincte', () => {
    const entries = [
      ...hub.matchAll(/label: t\('settings\.[^']+',\s*'[^']*'\),\s*icon: (\w+),/g),
    ].map((m) => m[1]);
    expect(entries.length).toBeGreaterThanOrEqual(8);
    expect(new Set(entries).size).toBe(entries.length);
  });

  it('langue, session, rappels et navigation restent alignés entre onglet et hub', () => {
    // Onglet : langue = Languages, session = Timer, rappels = Notification.
    expect(tab).toMatch(
      /icon: <DuoIcon icon=\{Languages\} size=\{20\} \/>,\s*label: t\('settings\.uiLanguage'/,
    );
    expect(tab).toMatch(
      /icon: <DuoIcon icon=\{Timer\} size=\{20\} \/>,\s*label: t\('settings\.session'/,
    );
    expect(tab).toMatch(
      /icon: <DuoIcon icon=\{Notification\} size=\{20\} \/>,\s*label: t\('settings\.reminders'/,
    );
    // Hub : mêmes rôles, mêmes signes.
    expect(hub).toMatch(/label: t\('settings\.uiLanguage'[^)]*\),\s*icon: Languages,/);
    expect(hub).toMatch(/label: t\('settings\.session'[^)]*\),\s*icon: Timer,/);
    expect(hub).toMatch(/label: t\('settings\.navigationSettings'[^)]*\),\s*icon: LayoutGrid,/);
  });
});
