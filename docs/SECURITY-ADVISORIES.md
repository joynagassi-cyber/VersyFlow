# Dependency security advisories — registre VersyFlow

> Date : 2026-11-30 · Branche : `arena/201053c9-versyflow` (PR #27 fusionnée) · Corpus : npm (`package-lock.json`).
> Ce registre est la source de vérité locale pour l'état des advisories. Il ne remplace pas l'examen
> humain d'une alerte, et il ne prétend pas résoudre ce qui n'est pas corrigeable sans rupture.

## 1. Deux « inventaires » coexistent — ne pas les confondre

| Source | Résultat (2026-11-30) | Notes |
|---|---|---|
| `npm audit --package-lock-only` sur `origin/main` | **20** (3 critical, 4 high, 13 moderate) | Proxy local fiable, reproductible en CI |
| `npm audit` sur cette branche | **2** (1 high, 1 moderate) | Voir tableau §3 |
| Bannière GitHub au `git push` du 2026-11-30 (dependency graph, branche par défaut) | **4** (1 high, 3 moderate) | Observation post-merge PR #27 : le chiffre affiché a baissé (31 → 4). Non énumérable depuis cette intégration — même limite de scope qu'avant, voir ci-dessous |
| Bannière GitHub au `git push` (dependency graph, branche par défaut) | **31** (3 critical, 18 high, 10 moderate) | Relevé lors de la création du registre. Comptabilise plus d'occurrences (majors/transitifs) et/ou des bases advisory plus larges |
| REST `dependabot/alerts` | **403 Resource not accessible by integration** | Le jeton GitHub de cette intégration n'a pas le scope security |
| GraphQL `vulnerabilityAlerts` (filtre `OPEN`, puis `DISMISSED`, `FIXED`) | **0 / 0 / 0** | Soit les alertes Dependabot ne sont pas activées sur le dépôt, soit le scope est masqué — non énumérable ici |

**Conséquence honnête** : la liste détaillée des 31 signalements GitHub n'est pas accessible depuis
cette intégration. Ce document couvre ce qui est vérifiable (npm audit sur la branche par défaut,
verrou npm) et ce qui est livré sur cette branche. Pour énumérer le 31, il faut soit un
administrateur/security manager qui active ou partage les alertes Dependabot, soit la vue web
*Security → Dependabot*.

## 2. Ce que la branche corrige déjà (PR #26)

| Package | Gravité (main) | Correction |
|---|---|---|
| `cross-spawn` | critical (7.0.0–7.0.6) | lockfile → 7.1.2 |
| `tinypool` | critical (≤2.1.1) | `vitest` 3.2.7 → `^5.1.2` |
| `vitest` | critical (≤4.1.10) | `^5.1.2` |
| `zod` | high (<4.6.6) | `^4.6.7` |
| `tar` | high (≤8.0.1) | override `^8.1.2` + lockfile |
| `ws` | high | lockfile 7.5.13→7.5.14, 8.21.1→8.23.1 |
| `i18next` | moderate (<26.3.4) | `^27.2.10` |
| `@vitest/coverage-v8`, `@vitest/ui`, `@vitest/mocker`, `vitest` | moderate | `^5.1.2` |
| `glob`, `minimatch`, `test-exclude` (chaîne vitest) | moderate | résolu par vitest 5 |
| `@typescript-eslint/*` (5 paquets) + `minimatch` | moderate | `@typescript-eslint` 7 → `^8.74.0` + correction de 128 findings (103 auto-fix + 25 manuels) |
| `vaul` | — | épinglé (`1.1.2`, sans caret) pour éviter une dérive |

**Supprimé** : `better-sqlite3` + `@types/better-sqlite3` (dépendance native non importée nulle part ; la
couche sémantique utilise un driver injecté). **Non utilisé par aucun script, aucune CI, aucune app livrée.**

## 3. Ce qui reste — 2 findings, une seule paire

| Package | Gravité | Plage affectée | Fix | Statut |
|---|---|---|---|---|
| `react-router` | high | 6.0.0 – 7.18.2 | `react-router-dom@7.18.7` (semver major) | **Bloqué** |
| `react-router-dom` | moderate | 6.0.0-alpha.0 – 7.17.0 | idem | **Bloqué** |

**Pourquoi bloqué.** `react-router` est épinglé à la ligne 6.x par **`@ionic/react-router@9.0.15`**,
dont le peer range est `react-router >= 6.4.0 < 7`. Passer en 7.x casserait la compatibilité déclarée
au démarrage ; `npm --force` n'est pas une option. Vérifié : aucune version 6.x n'est reconnue corrigée
par la base advisory (`6.30.6` installé est toujours dans la plage affectée).

**Exposition réelle — SPA déclarative, sans SSR, sans RSC, sans Framework Mode.** Les advisories récents
couvrent majoritairement : RSC unstable / Framework Mode (hors scope applicatif), hydration SSR
(hors scope), DoS sur manifeste serveur (hors scope — pas de serveur Node), et des **open-redirects
via chemins arbitraires** (`<Link>`, `useNavigate`, `redirect()`) qui supposent une destination
contrôlée par un attaquant. VersyFlow ne navigue que vers des routes internes construites à partir de
données internes (références bibliques parsées, ids de corpus) ; aucune destination utilisateur arbitraire
n'est acceptée dans `navigate()` — à préserver en revue de code. **Ne pas interpréter « hors scope » comme
« sans risque »** : la seule correction sûre reste React Router ≥ 7.18.x dès que l'écosystème le permet.

**Chemin de résolution** (décision produit requise, hors de cette branche) :
1. Attendre une version d'`@ionic/react-router` (≥ 9.0.16, ou Ionic 10) autorisant `react-router >= 7` ; ou
2. Remplacer la couche de routage Ionic (estimation et recette nécessaires — pas un changement mécanique) ; puis
3. `react-router[-dom]@^7.18.7+`, valider navigation complète + tests e2e.

## 4. Hors périmètre npm (à ne pas oublier)

- **Gradle** (`android/*.gradle`) : versions déclarées non corrélées à une vulnérabilité connue
  depuis ce référentiel ; à surveiller à chaque mise à jour d'Android Studio/AGP.
- **Cargo** (`rust/fsrs-wasm/Cargo.lock`) : audit non effectué ici (hors npm ; `cargo audit` à lancer
  dans l'environnement Rust).
- **Actions GitHub** : avertissement Node 20→24 sur `actions/*@v4` (dépréciation, pas une CVE).
- **Bannière « 31 » (création du registre) puis « 4 » (post-merge PR #27)** : à traiter côté dépôt (activation des alertes + triage web), cf. §1 ; le chiffre réel courant n’est pas énumérable depuis cette intégration.

## 5. Règles de maintenance

1. Après chaque bump de dépendance : `npm audit --omit=dev` (production) et `npm audit` (complet) doivent
   être relus, et ce tableau mis à jour.
2. Aucune mise à jour en `--force` ; chaque exception doit être inscrite ici avec sa justification.
3. Les secrets GitHub (signing) ne sont jamais requis pour corriger une advisory — ne pas les demander ni les exposer.
4. `npm run i18n:release-check` n'est pas contournable et reste hors de ce registre.
