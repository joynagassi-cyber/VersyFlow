# Revue déterministe i18n — état du dépôt

Cette revue est exécutée par l’agent et par les outils du dépôt. Elle n’est **pas** une revue nominative par un locuteur, ni une certification de la qualité des traductions. Les résultats concernent les dictionnaires et les règles effectivement contrôlés, pas l’ensemble des parcours sur tous les appareils.

## Contrôles reproductibles

| Commande | Résultat observé | Périmètre |
|---|---|---|
| `npm run i18n:release-check` | Échec attendu : 45/45 preuves de revue absentes ; 0 chaîne manquante, vide ou variable i18next divergente | Dictionnaires runtime aplatis ; empreintes source et cible |
| `npm run i18n:audit` | 45/45 locales sans clé manquante ni variable divergente ; aucune clé littérale source absente de l’anglais | Audit structurel du dépôt ; rapport généré dans `docs/design/validation/locale-resources/results.json` |
| `npm run i18n:audit-residue` | 0 erreur dure sur 45 locales et 181 fichiers TSX examinés | Motifs et listes d’exceptions du script : résidus connus, corruptions et littéraux JSX ; ne détecte pas toutes les erreurs linguistiques |
| `npm run i18n:check-generated` | Réussi | Polices et données de calendrier générées |
| `npx vitest run tests/unit/i18n` | 20 fichiers, 241 tests réussis | Tests i18n ciblés, dont catégories plurielles, interpolation et import de revue |

Le contrôle des catégories plurielles est notamment assuré par `tests/unit/i18n/structural-completion.test.ts`. Les résultats d’un contrôle mécanique ne prouvent pas que les accords, nuances, termes bibliques ou formulations sont corrects dans une langue donnée. Les listes d’exceptions de l’audit de résidus représentent des choix prédéfinis, pas une vérification linguistique exhaustive.

## Examen ciblé de l’agent : panneau des mots à risque

L’agent a comparé les libellés français et anglais du panneau avec ses états réels et le masquage automatique :

- Lorsque tous les mots de la liste sont masqués par l’utilisateur, l’ancien message affirmait à tort qu’aucun mot à risque n’avait été détecté. Le message décrit maintenant les mots masqués.
- Le texte sur la priorité précisait insuffisamment que celle-ci concerne le **masquage automatique** ; la formulation française et l’anglais ont été corrigés.
- Ces corrections portent sur `src/domains/memorization/ui-copy.ts`, pas sur les 45 dictionnaires ; tests : `tests/design/heat-words-copy.test.tsx`.

## Limites et suite

Le contrôle de publication actuel exige des preuves de revue humaine et reste rouge ; aucune preuve n’a été fabriquée. Les copies hors dictionnaires, notamment `ui-copy.ts` et certaines indications pédagogiques, ne sont pas couvertes par ses empreintes : elles existent en français et en anglais, les autres langues recevant le repli anglais. L’audit automatique des dictionnaires ne garantit donc pas que chaque écran soit entièrement traduit.

L’export `scripts/i18n/export-full-review.cjs` facilite l’examen de toutes les valeurs présentes et indique les clés propres à une langue ainsi que les références de pluriel ; il n’attribue aucune approbation. Après toute modification de dictionnaire, relancer le contrôle et utiliser les nouvelles empreintes. Le résultat présent ne permet pas d’affirmer que les 45 traductions ont toutes été relues sémantiquement.
