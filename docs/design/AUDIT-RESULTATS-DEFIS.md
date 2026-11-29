# Résultats de défi — scores locaux et récompenses

Date : 25 novembre 2026.

## Défaut confirmé

L’écran de résultats affichait un bloc « Récompenses / Badge d’équipe », un bonus fixe de 50 et « Bonus pour chacun », y compris avant la clôture. Le code consulté ne persistait pas d’attribution de badge : `pointsForChallenge` est un calcul pur et `useFamilyPoints` réutilise ce barème pour le classement local. Cette présentation allait donc au-delà du comportement réel.

Les audits antérieurs des séances et des formulaires ne couvraient pas cette promesse résiduelle dans les résultats de défi. Cette campagne complète ces preuves ; elle ne les transforme pas rétroactivement en validation exhaustive.

## Corrections

- Suppression du bloc de récompense et du badge présenté comme attribué.
- La troisième statistique affiche l’objectif réel, au lieu de répéter un bonus fixe.
- Le classement est explicitement intitulé « Classement local · points calculés ».
- Une note explique que le calcul repose sur la progression enregistrée sur cet appareil, sans attribution de badge ni crédit de points distant.
- Le nombre de points reste visible, sans préfixe « + » suggérant un versement. Le rang et la progression sont séparés ; les fractions utilisent un îlot directionnel LTR en arabe.
- La consigne provisoire décrit le calcul réel : `min(25, 50 × progression / objectif)`, arrondi, puis 50 par participant après clôture. Le barème existant n’est pas modifié.
- Boutons de sortie de 48 px minimum. Nouveaux textes en français, anglais et arabe.

## Preuves

### Tests

Deux nouveaux cas dans `tests/design/family-session-integrity.test.tsx` : défi actif (Alice 25, Bob 0), défi terminé (50 chacun), absence de badge/récompense inventée, présence des consignes, et persistance inchangée après lecture et remontage du composant.

- Intégrité famille + service de points : **15 tests réussis**.
- Suite design : **119 fichiers / 806 tests réussis**, en 162,64 s.
- TypeScript et lint ciblé : réussis.
- Build mock : réussi, 11,03 s.
- `git diff --check` : réussi.

### Navigateur

Script : `scripts/design/audit-family-challenge-results.cjs`.
Preuves : `validation/family-challenge-results/`.

Trois parcours réussis : FR390, EN1440 et AR320. Pour chacun, les états actif et terminé sont ouverts puis rechargés. Le script vérifie le score attendu (25 puis 50), les nouvelles consignes, l’absence du libellé de badge attribué, le stockage local inchangé, l’absence de débordement documentaire et l’absence d’exception JavaScript non interceptée. Six captures sont enregistrées. Les captures finale FR et provisoire AR ont été inspectées visuellement.

Fixtures locales exclusivement : aucun compte ni défi distant réel n’est utilisé. L’état terminé est préparé directement en fixture pour isoler cet écran ; le parcours de clôture lui-même reste couvert par la campagne antérieure `audit-family-sessions.cjs`.

## Limites

- La suite globale n’a pas été relancée dans ce lot. Sa dernière exécution reste à 2 039 tests réussis et un échec de budget de traductions ; ne pas présenter ce résultat antérieur comme un passage global vert du code actuel.
- Audit structurel des ressources relancé : FR/EN sans clé manquante ; AR : 1 286 manquantes. La navigation et plusieurs libellés historiques restent en anglais en RTL.
- Le stockage historique des participants demeure indexé par nom ; sa migration vers des identifiants stables reste ouverte.
- Ce lot ne certifie pas la robustesse du barème face à toutes les anciennes données corrompues, ni une attribution distante, un fonctionnement multi-appareils ou toutes les langues/thèmes.
- Le registre des 92 fichiers ne progresse que pour les preuves de cet écran. Il n’est pas déclaré entièrement audité.
