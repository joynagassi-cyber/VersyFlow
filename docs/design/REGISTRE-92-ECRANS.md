# Registre des 92 fichiers écran / coquille / atelier

Ce registre empêche de confondre le nombre de fichiers avec le nombre de routes validées. Il existe **92 fichiers TSX dans `app/` : 86 candidats écran, 2 coquilles et 4 ateliers techniques**. Certains des 86 sont des redirections. La campagne navigateur porte sur 95 URL/scénarios, pas sur 95 écrans uniques.

Les tests indiqués sont des **points d’entrée repérés par import direct dans leur source**, pas une preuve que tous leurs états/langues sont validés. Les contrôles de rendu initial sont détaillés par URL dans `validation/audit-multilingual/results.json` (incluant URL demandée et URL résolue). Ne pas déduire une validation de l’onboarding de sa redirection vers Accueil.

**Pour chaque écran produit, la clôture exige encore une ligne de preuve pour :** succès, attente prolongée, vide pertinent, panne avec reprise, action désactivée pertinente ; contenu très long/absent ; toutes les langues prises en charge et variantes typographiques. « À compléter » signifie exactement que cette preuve exhaustive n’existe pas, pas que l’écran est cassé. Une page statique n’a pas à inventer une panne réseau : le cas non applicable doit être justifié pendant sa revue dédiée.

Campagne transversale de finalisation : voir `FINALISATION-INTERFACE.md` et `PASSAGE-AU-BACKEND.md`. Les 285 rendus initiaux et les parcours ciblés complètent ce registre sans fermer par déduction ses variantes linguistiques ou matérielles.

| Fichier | Rôle | Tests avec import direct (repères, non certification) | État de la revue des variantes |
|---|---|---|---|
| `app/(tabs)/_layout.tsx` | coquille | — | Hors décompte des écrans produit |
| `app/(tabs)/auth/index.tsx` | candidat écran | `theme-adaptive-screens.test.ts` | À compléter — cinq états / langues / données |
| `app/(tabs)/auth/login.tsx` | candidat écran | `theme-adaptive-screens.test.ts`; `onboarding-redesign.test.tsx` | À compléter — cinq états / langues / données |
| `app/(tabs)/auth/signup.tsx` | candidat écran | `theme-adaptive-screens.test.ts`; `onboarding-redesign.test.tsx` | À compléter — cinq états / langues / données |
| `app/(tabs)/explore.tsx` | candidat écran | `bible-explore-premium.test.ts`; `scale-and-switches.test.ts` | À compléter — cinq états / langues / données |
| `app/(tabs)/index.tsx` | candidat écran | `desktop-shell.test.ts`; `home-counts-honesty.test.ts`; `home-locale.test.ts`; `lot-journeys-and-polish.test.ts`; `scale-and-switches.test.ts`; `solar-glass.test.ts`; `home-reference.test.tsx` | À compléter — cinq états / langues / données |
| `app/(tabs)/memorization.tsx` | candidat écran | `editorial-screens.test.tsx` | À compléter — cinq états / langues / données |
| `app/(tabs)/progress.tsx` | candidat écran | `demo-progress.test.ts`; `loading-and-empty.test.ts`; `progress-premium.test.ts`; `scale-and-switches.test.ts`; `screen-skeletons.test.tsx`; `solar-glass.test.ts` | À compléter — cinq états / langues / données |
| `app/(tabs)/settings.tsx` | candidat écran | `controls-and-headings.test.ts`; `scale-and-switches.test.ts`; `settings-premium.test.ts`; `solar-glass.test.ts` | À compléter — cinq états / langues / données |
| `app/+not-found.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/__dev/duotone-lab/index.tsx` | atelier technique | — | Hors décompte des écrans produit |
| `app/__dev/icon-pill/index.tsx` | atelier technique | — | Hors décompte des écrans produit |
| `app/__dev/responsive-preview.tsx` | atelier technique | `device-cases.test.tsx`; `preview-lab.test.tsx` | Hors décompte des écrans produit |
| `app/achievements/index.tsx` | candidat écran | `data-screen-states.test.ts` | À compléter — cinq états / langues / données |
| `app/analytics/dashboard.tsx` | candidat écran | `analytics-honesty.test.ts`; `controls-and-headings.test.ts`; `loading-and-empty.test.ts`; `premium-finish.test.ts`; `screen-skeletons.test.tsx`; `solar-glass.test.ts` | À compléter — cinq états / langues / données |
| `app/bible/explorer.tsx` | candidat écran | `journeys-and-modals.test.ts`; `lot-journeys-and-polish.test.ts`; `premium-finish.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/collections/index.tsx` | candidat écran | `desktop-shell.test.ts`; `remaining-collections.test.tsx` | FR/EN/AR : panne, réessai, vide→création, doublon exercés ; reste des variantes à compléter |
| `app/comparison/result.tsx` | candidat écran | `controls-and-headings.test.ts` | À compléter — cinq états / langues / données |
| `app/comparison/translation.tsx` | candidat écran | `journeys-and-modals.test.ts`; `premium-finish.test.ts`; `screen-skeletons.test.tsx` | Sélecteur : recherche, aucun résultat, choix, automatique, Échap/focus sur 6 configurations ; tests de composant : attente, erreur/reprise, verset absent, réponse tardive ; reste à compléter |
| `app/dev/index.tsx` | atelier technique | — | Hors décompte des écrans produit |
| `app/family/activity.tsx` | candidat écran | `family-challenge-list.test.tsx`; `family-scoring.test.ts` | Données retenues masquées après déconnexion en composant ; cible réaction 48 px ; rendu initial FR/EN/AR recontrôlé sur build final ; panne écriture des réactions et variantes restantes ouvertes |
| `app/family/challenges/detail.tsx` | candidat écran | `family-mode.test.ts` | FR390/EN1440/AR320 avec fixtures locales : périmètre famille et résultats contrôlés ; compteurs et garde-fous testés en composant/store ; autres variantes ouvertes |
| `app/family/challenges/index.tsx` | candidat écran | `family-mode.test.ts`; `family-challenge-list.test.tsx` | FR390/EN1440/AR320 : trois filtres, valeurs bornées, entrées orphelines ignorées, lecture sans écriture ; déconnexion/famille absente ou changée en composant ; autres variantes ouvertes |
| `app/family/challenges/new.tsx` | candidat écran | `family-creation-states.test.tsx` | FR390/EN1440/AR320 : erreur disque réelle simulée, brouillon conservé, reprise Entrée unique ; chargement/membres tardifs/homonymes/changement famille en composant ; autres variantes ouvertes |
| `app/family/challenges/results.tsx` | candidat écran | `family-mode.test.ts`; `family-session-integrity.test.tsx` | FR390/EN1440/AR320 : états actif/terminé, score local explicite, aucun badge attribué, lecture/rechargement sans écriture et absence de débordement ; périmètre famille testé ; autres variantes ouvertes |
| `app/family/create.tsx` | candidat écran | `family-mode.test.ts` | À compléter — cinq états / langues / données |
| `app/family/home.tsx` | candidat écran | `family-mode.test.ts`; `family-reference.test.tsx` | À compléter — cinq états / langues / données |
| `app/family/invite.tsx` | candidat écran | `family-mode.test.ts` | À compléter — cinq états / langues / données |
| `app/family/join.tsx` | candidat écran | `family-mode.test.ts` | À compléter — cinq états / langues / données |
| `app/family/leaderboard.tsx` | candidat écran | `family-challenge-list.test.tsx`; `family-scoring.test.ts` | Non-participants exclus par le service ; déconnexion et lecture membres en erreur distinguées ; rendu initial FR/EN/AR recontrôlé ; états de reprise et variantes restantes non tous exercés en navigateur |
| `app/family/member.tsx` | candidat écran | `family-mode.test.ts`; `loading-and-empty.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/family/members.tsx` | candidat écran | `family-mode.test.ts`; `loading-and-empty.test.ts`; `screen-skeletons.test.tsx` | Chargement partagé : panne/reprise, changement de famille et absence testés par hook ; rendu initial FR/EN/AR ; autres données/actions à compléter |
| `app/family/points.tsx` | candidat écran | `family-mode.test.ts`; `family-points-scope.test.tsx` | FR390/EN1440/AR320 : barème réel, contributions de la seule famille active, lecture sans écriture ; profils tardifs/déconnexion/lecture impossible/total partiel testés au hook ; autres variantes ouvertes |
| `app/family/presentation.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/family/profile.tsx` | candidat écran | `family-mode.test.ts` | À compléter — cinq états / langues / données |
| `app/family/session/live.tsx` | candidat écran | `family-mode.test.ts`; `family-sync-honesty.test.ts` | FR390/EN1440/AR320 avec fixtures locales : périmètre famille et résultats contrôlés ; compteurs et garde-fous testés en composant/store ; autres variantes ouvertes |
| `app/family/session/prepare.tsx` | candidat écran | `family-sync-honesty.test.ts`; `family-creation-states.test.tsx` | FR390/EN1440/AR320 : erreur disque réelle simulée, reprise Entrée, séance démarrée et participants locaux ; variantes de sélection en composant ; autres variantes ouvertes |
| `app/family/session/summary.tsx` | candidat écran | `family-mode.test.ts` | FR390/EN1440/AR320 avec fixtures locales : périmètre famille et résultats contrôlés ; compteurs et garde-fous testés en composant/store ; autres variantes ouvertes |
| `app/family/settings.tsx` | candidat écran | `family-mode.test.ts`; `scale-and-switches.test.ts` | À compléter — cinq états / langues / données |
| `app/family/sync.tsx` | candidat écran | `controls-and-headings.test.ts`; `family-mode.test.ts`; `family-sync-honesty.test.ts` | À compléter — cinq états / langues / données |
| `app/mastery/index.tsx` | candidat écran | `data-screen-states.test.ts` | À compléter — cinq états / langues / données |
| `app/memorization/confirm.tsx` | candidat écran | `practice-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/memorization/flashcard.tsx` | candidat écran | `loading-and-empty.test.ts`; `screen-skeletons.test.tsx`; `remaining-practice.test.tsx` | À compléter — cinq états / langues / données |
| `app/memorization/session.tsx` | candidat écran | `journeys-and-modals.test.ts`; `memorization-modes.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/memorization/start.tsx` | candidat écran | `practice-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/memorization/workspace.tsx` | candidat écran | `screen-skeletons.test.tsx`; `writing-private-header.test.tsx` | À compléter — cinq états / langues / données |
| `app/memory/flashcard.tsx` | candidat écran | `memorization-modes.test.ts`; `premium-finish.test.ts` | À compléter — cinq états / langues / données |
| `app/memory/recall-writing.tsx` | candidat écran | `memorization-modes.test.ts` | À compléter — cinq états / langues / données |
| `app/notes.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/notifications.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/onboarding/_layout.tsx` | coquille | `onboarding-redesign.test.tsx` | Hors décompte des écrans produit |
| `app/onboarding/fsrs-introduction.tsx` | candidat écran | `lot-journeys-and-polish.test.ts` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/onboarding/journey.tsx` | candidat écran | `onboarding-journey.test.tsx`; `onboarding-preferences.test.tsx` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/onboarding/language-select.tsx` | candidat écran | `lot-journeys-and-polish.test.ts`; `onboarding-redesign.test.tsx` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/onboarding/reminder-config.tsx` | candidat écran | `lot-journeys-and-polish.test.ts`; `onboarding-preferences.test.tsx` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/onboarding/session-config.tsx` | candidat écran | `lot-journeys-and-polish.test.ts` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/onboarding/translation-select.tsx` | candidat écran | `lot-journeys-and-polish.test.ts` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/onboarding/welcome.tsx` | candidat écran | `onboarding-journey.test.tsx` | FR390 / EN1440 / AR320 : parcours réel et reprise exercés ; autres langues/états à compléter |
| `app/profile/create.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/profile/index.tsx` | candidat écran | `settings-premium.test.ts` | Redirection vers l’onglet Profil ; pas un profil indépendant |
| `app/profile/select.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/review/History.tsx` | candidat écran | `controls-and-headings.test.ts`; `desktop-shell.test.ts`; `lot-journeys-and-polish.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/review/calendar.tsx` | candidat écran | `controls-and-headings.test.ts`; `home-counts-honesty.test.ts`; `lot-journeys-and-polish.test.ts` | À compléter — cinq états / langues / données |
| `app/review/queue.tsx` | candidat écran | `journeys-and-modals.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/review/session.tsx` | candidat écran | `screen-skeletons.test.tsx`; `practice-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/review/summary.tsx` | candidat écran | `controls-and-headings.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/search/index.tsx` | candidat écran | `desktop-shell.test.ts`; `search-recovery.test.tsx` | Rejet/absence index, saisie conservée, reprise sans rechargement testés en composant ; rendu initial FR/EN/AR recontrôlé ; autres langues/états ouverts |
| `app/semantic/attach.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/semantic/community.tsx` | candidat écran | `scale-and-switches.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/concept.tsx` | candidat écran | `scale-and-switches.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/data.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/semantic/index.tsx` | candidat écran | `scale-and-switches.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/node.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/review.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/suggestions.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/tags/new.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/semantic/tags.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/tree.tsx` | candidat écran | `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/semantic/verse.tsx` | candidat écran | `journeys-and-modals.test.ts`; `scale-and-switches.test.ts`; `screen-skeletons.test.tsx` | À compléter — cinq états / langues / données |
| `app/settings/about.tsx` | candidat écran | `lot-journeys-and-polish.test.ts`; `settings-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/settings/appearance.tsx` | candidat écran | `appearance-background.test.ts`; `appearance-corrections.test.ts`; `appearance-glass.test.ts`; `lot-journeys-and-polish.test.ts`; `scale-and-switches.test.ts`; `solar-glass.test.ts`; `settings-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/settings/available-translations.tsx` | candidat écran | `controls-and-headings.test.ts` | À compléter — cinq états / langues / données |
| `app/settings/backup.tsx` | candidat écran | `controls-and-headings.test.ts`; `lot-journeys-and-polish.test.ts` | FR390/EN1440/AR320 : export/import, rejet, annulation, doublons et préservation exercés ; panne partielle et compte testé en composant/service ; autres variantes ouvertes |
| `app/settings/data.tsx` | candidat écran | `lot-journeys-and-polish.test.ts` | À compléter — cinq états / langues / données |
| `app/settings/index.tsx` | candidat écran | `controls-and-headings.test.ts`; `desktop-shell.test.ts`; `settings-premium.test.ts` | À compléter — cinq états / langues / données |
| `app/settings/languages.tsx` | candidat écran | `lot-journeys-and-polish.test.ts`; `settings-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/settings/navigation.tsx` | candidat écran | `controls-and-headings.test.ts`; `lot-journeys-and-polish.test.ts`; `settings-premium.test.ts`; `settings-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/settings/privacy.tsx` | candidat écran | `lot-journeys-and-polish.test.ts`; `settings-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/settings/reminders.tsx` | candidat écran | `lot-journeys-and-polish.test.ts`; `scale-and-switches.test.ts` | À compléter — cinq états / langues / données |
| `app/settings/session.tsx` | candidat écran | — | À compléter — cinq états / langues / données |
| `app/settings/theme-picker.tsx` | candidat écran | `controls-and-headings.test.ts`; `settings-playbook.test.tsx` | À compléter — cinq états / langues / données |
| `app/splash.tsx` | candidat écran | `controls-and-headings.test.ts`; `theme-adaptive-screens.test.ts` | À compléter — cinq états / langues / données |
