import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { fr } from '@/i18n/locales/fr';
import { en } from '@/i18n/locales/en';

/**
 * Copie du récit d'accueil.
 *
 * C'est le seul contenu narratif livré en `fr` et `en` uniquement. Ses clés ne
 * sont donc pas enregistrées dans i18next : `structural-completion` exige que
 * chaque clé anglaise existe dans les 45 langues, et traduire ces phrases dans
 * 43 langues sans relecteur ne serait pas une livraison honnête. Les clés
 * restent la source de la copie ; on les lit ici, en français, avec l'anglais
 * en repli — la langue de repli déclarée par i18next.
 *
 * Conséquence : les quelque 80 replis français codés en dur ne s'affichent
 * plus dans une interface arabe, hindi ou swahili. Un utilisateur arabophone
 * lit l'anglais, comme pour toute autre clé non traduite de l'application.
 */
type Catalog = Readonly<Record<string, unknown>>;

function resolve(catalog: unknown, key: string): string | undefined {
  let node: unknown = catalog;
  for (const step of key.split('.')) {
    if (!node || typeof node !== 'object') return undefined;
    node = (node as Catalog)[step];
  }
  return typeof node === 'string' ? node : undefined;
}

/** Retourne la copie du récit pour une langue donnée, clé complète en argument. */
export function welcomeCopy(language: string | undefined): (key: string) => string {
  const catalog: unknown = (language ?? 'fr').toLowerCase().startsWith('fr')
    ? fr
    : en;
  return (key) => resolve(catalog, key) ?? resolve(en, key) ?? '';
}

/**
 * Copie réactive : suit `changeLanguage` sans recharger la page. Le repli
 * `'fr'` couvre les rendus sans provider i18n (tests unitaires) et garde la
 * langue de référence du récit.
 */
export function useWelcomeCopy(): (key: string) => string {
  const { i18n } = useTranslation();
  const language = i18n?.resolvedLanguage ?? i18n?.language ?? 'fr';
  return useMemo(() => welcomeCopy(language), [language]);
}
