/**
 * La chaîne de la boucle mode complémentaire — logique pure, testable.
 *
 * Ordre pédagogique : Ancrage (Révéler) → Reconstruction cued (Masquer) →
 * Récupération auto-notée (Cartes) → Récupération objective cued (Référence,
 * P-005) → Vérification totale (Écrire) → sortie vers l'espacement FSRS.
 *
 * Aucune transition ne saute de maillon : chaque seuil est une préférence
 * pédagogique révisable, documentée dans DECISIONS.md — jamais un jugement
 * sur l'apprenant.
 */

export type WorkspaceMode = 'reveal' | 'mask' | 'cards' | 'reference' | 'write';

/** Ordre stable de la boucle — sert aussi à la navigation clavier 1–5. */
export const MODE_LOOP_ORDER: WorkspaceMode[] = [
  'reveal',
  'mask',
  'cards',
  'reference',
  'write',
];

/** Seuils de recommandation — valeur de score 0..1 comparée ci-dessus. */
export const RECOMMENDATION_THRESHOLDS: Readonly<Record<WorkspaceMode, number | null>> = {
  reveal: 0.9,
  mask: 0.8,
  cards: 0.9,
  reference: 0.85,
  write: null,
};

/**
 * Retourne le mode suivant recommandé, ou `null` :
 *  - `null` quand le score est insuffisant, ou que le mode courant est le
 *    dernier de la boucle (Écrire) — la vérification ne mène nulle part
 *    d'autre que vers l'espacement FSRS.
 */
export function recommendedNextMode(
  mode: WorkspaceMode,
  lastScore: number | null,
): WorkspaceMode | null {
  const threshold = RECOMMENDATION_THRESHOLDS[mode];
  if (threshold === null || lastScore === null || lastScore < threshold) {
    return null;
  }
  const idx = MODE_LOOP_ORDER.indexOf(mode);
  if (idx < 0 || idx >= MODE_LOOP_ORDER.length - 1) return null;
  return MODE_LOOP_ORDER[idx + 1];
}

/** Le mode suivant dans l'ordre de la boucle (borné au dernier). */
export function nextModeInLoop(mode: WorkspaceMode): WorkspaceMode {
  const idx = MODE_LOOP_ORDER.indexOf(mode);
  const max = MODE_LOOP_ORDER.length - 1;
  return MODE_LOOP_ORDER[Math.min(Math.max(idx, 0) + 1, max)];
}
