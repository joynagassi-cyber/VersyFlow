# Inventaire des parcours métier

Généré par `node scripts/journey-inventory.mjs`. Ne pas éditer à la main.

Routes déclarées dans `src/main.tsx` : **101**.
Parcours inventoriés : **16** — actifs **16**, partiels **0**, absents **0**.

| Parcours                 | Routes | Tests                                                                                                                                           | Données   | État      |
| ------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------- |
| Démarrage et onboarding  | 8      | `tests/api/navigation-api.test.ts`<br>`tests/design/mobile-navigation-catalog.test.tsx`<br>`tests/design/onboarding-journey.test.tsx`<br>+6     | —         | **actif** |
| Authentification         | 3      | `tests/api/navigation-api.test.ts`<br>`tests/design/family-challenge-list.test.tsx`<br>`tests/design/family-reference.test.tsx`<br>+5           | —         | **actif** |
| Accueil et navigation    | 6      | `tests/api/navigation-api.test.ts`<br>`tests/design/batch-navigation.test.ts`<br>`tests/design/home-reference.test.tsx`<br>+15                  | —         | **actif** |
| Explorer la Bible        | 5      | `tests/api/navigation-api.test.ts`<br>`tests/design/batch-navigation.test.ts`<br>`tests/design/bible-book-names.test.ts`<br>+41                 | présentes | **actif** |
| Lire un chapitre         | 2      | `tests/api/navigation-api.test.ts`<br>`tests/design/app-shells.test.ts`<br>`tests/design/bible-book-names.test.ts`<br>+33                       | présentes | **actif** |
| Mémoriser un verset      | 5      | `tests/api/navigation-api.test.ts`<br>`tests/design/app-shells.test.ts`<br>`tests/design/editorial-screens.test.tsx`<br>+16                     | présentes | **actif** |
| Réviser (FSRS)           | 5      | `tests/api/navigation-api.test.ts`<br>`tests/design/editorial-screens.test.tsx`<br>`tests/design/mobile-drawer.test.tsx`<br>+12                 | présentes | **actif** |
| Comparer les traductions | 2      | `tests/api/navigation-api.test.ts`<br>`tests/api/theme-api.test.ts`<br>`tests/design/batch-navigation.test.ts`<br>+23                           | présentes | **actif** |
| Mémoire sémantique       | 12     | `tests/design/measured-skeletons.test.ts`<br>`tests/design/remaining-semantic-hooks.test.tsx`<br>`tests/design/route-skeletons.test.tsx`<br>+10 | présentes | **actif** |
| Collections et succès    | 2      | `tests/api/navigation-api.test.ts`<br>`tests/design/mobile-drawer.test.tsx`<br>`tests/design/remaining-collections.test.tsx`<br>+3              | —         | **actif** |
| Maîtrise et analytique   | 2      | `tests/api/navigation-api.test.ts`<br>`tests/api/progress-service-api.test.ts`<br>`tests/design/analytics-honesty.test.ts`<br>+9                | —         | **actif** |
| Recherche                | 1      | `tests/api/navigation-api.test.ts`<br>`tests/design/mobile-navigation-catalog.test.tsx`<br>`tests/design/search-recovery.test.tsx`<br>+1        | présentes | **actif** |
| Famille et partage       | 21     | `tests/design/app-shells.test.ts`<br>`tests/design/demo-family.test.ts`<br>`tests/design/demo-isolation.test.ts`<br>+18                         | —         | **actif** |
| Profil                   | 3      | `tests/api/navigation-api.test.ts`<br>`tests/design/profile-covers.test.tsx`<br>`tests/design/route-skeletons.test.tsx`<br>+6                   | —         | **actif** |
| Réglages                 | 12     | `tests/api/navigation-api.test.ts`<br>`tests/design/app-shells.test.ts`<br>`tests/design/lot-journeys-and-polish.test.ts`<br>+6                 | —         | **actif** |
| Notifications            | 1      | `tests/api/navigation-api.test.ts`<br>`tests/e2e/notifications-flow.test.ts`                                                                    | —         | **actif** |

## Ce que chaque état veut dire

- **actif** — la route existe, l’écran est monté, un test cite le parcours.
  Cela ne prouve pas que ce test PASSE dans cet environnement : voir la
  section « échecs assumés » du plan (§7).
- **partiel** — la route existe mais aucun test ne la parcourt : le rendu
  n’est vérifié par rien dans le dépôt.
- **absent** — route ou écran manquant : le parcours n’existe pas.

Les données marquées « absentes du poste » sont des jeux bibliques non
versionnés (`data/`) : l’écran s’affiche, le contenu ne peut pas être vérifié
ici. Ce n’est pas une régression, c’est une limite de l’environnement.
