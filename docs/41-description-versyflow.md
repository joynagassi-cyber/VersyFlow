# VersyFlow — Description, vision et état actuel

> Document de présentation. Les faits d'état sont vérifiés dans le dépôt à la date du 18 décembre 2026 ; les éléments de vision reprennent la formulation de référence du projet.

---

## 1. Slogan

**Aucun slogan officiel n'est fixé dans le dépôt.** On y trouve seulement une accroche d'écran, « Mémorisation biblique intuitive » (`docs/04-user-flows.md`, `docs/08-ui-screens.md`), et une promesse produit (`docs/01-vision-produit.md`).

Propositions, à trancher :

| Option          | Slogan                                                            | Idée                                       |
| --------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| A (recommandée) | **Retenir la Parole, la vivre chaque jour.**                      | Mémorisation et application, sans pression |
| B               | **Lire, comprendre, retenir : la Parole habite votre quotidien.** | Parcours complet                           |
| C               | **Moins de bruit, plus de sens.**                                 | Positionnement sur la sobriété             |

---

## 2. Description courte (2 lignes)

VersyFlow est une application multiplateforme (Web, Android, iOS) qui aide à lire, comprendre et retenir la Bible grâce à la répétition espacée FSRS. Elle fonctionne hors connexion, sans compte imposé, avec des données stockées sur l'appareil.

---

## 3. Vision

VersyFlow veut faire de la mémorisation biblique une habitude naturelle, joyeuse et durable. L'application est un compagnon qui accompagne chacun dans la lecture, la compréhension, la mémorisation et la mise en pratique des Écritures, sans pression ni culpabilité.

- **Le texte reste au centre.** Les parcours personnalisés, les révisions intelligentes et la mémoire sémantique relient les versets entre eux et éclairent leur sens.
- **La vision s'étend à la famille et à la communauté.** Défis partagés, encouragements et progression commune pour apprendre ensemble et transmettre.
- **L'interface est éditoriale et chaleureuse.** Elle privilégie le calme, la concentration et le plaisir de revenir chaque jour.
- **Un parti pris : la profondeur.** VersyFlow refuse la dispersion. Moins de bruit, plus de sens, de fidélité au texte et de joie spirituelle.

---

## 4. État actuel (mesuré dans le dépôt)

### 4.1 Plateformes et architecture

| Élément            | État                                                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Plateformes        | Web, Android et iOS, via Capacitor 8 et React 18 / Vite                                                                                       |
| Fonctionnement     | 100 % frontend, sans backend ; données locales sur l'appareil                                                                                 |
| Compte             | Non requis                                                                                                                                    |
| Répétition espacée | FSRS via `ts-fsrs` 5                                                                                                                          |
| Publication        | Pipeline CI pour Web, APK Android et iOS. La signature iOS dépend de secrets Apple configurés, à confirmer avant toute publication en magasin |

### 4.2 Langues

- **45 catalogues d'interface** sont présents dans `src/i18n/locales/`, dont l'arabe et l'hébreu (RTL).
- **Couverture des clés** (comparée au français, 2 186 clés de référence) :
  - **Français** : complet (100 %).
  - **Anglais** : 17 clés manquantes.
  - **Polonais, portugais, russe** : environ 113 clés manquantes.
  - **Autres langues** : environ 120 clés manquantes, soit environ 95 % de couverture.
- Une clé manquante revient à l'anglais (`fallbackLng: 'en'` dans `src/i18n/i18next-init.ts`). L'interface reste donc entièrement utilisable dans les 45 langues, mais les textes non traduits s'affichent en anglais.

> Les langues sont **disponibles pour l'interface**, mais la **traduction n'est pas complète** hors français.

### 4.3 Bible

- **Une traduction livrée : Louis Segond 1910** (domaine public), embarquée dans l'application. Elle contient 66 livres, 1 189 chapitres et 31 170 versets, avec contrôle d'intégrité à chaque build.
- **Le catalogue annonce 57 traductions**, mais une seule est livrée. Les autres sont marquées comme indisponibles à l'écran plutôt que simulées.

### 4.4 Fonctionnalités en place

- Mémorisation verset par verset et passages multi-versets, avec plusieurs ateliers (texte à trous, cartes, rappel écrit, comparaison).
- Planification FSRS, mode « Reprise douce » pour les arriérés.
- Suivi de rétention, calendrier d'assiduité, historique des révisions.
- Notes personnelles, collections thématiques, recherche plein texte.
- Rappels locaux configurables, avec heures calmes.
- Profils locaux et mode Famille (défis partagés, sauvegarde et restauration JSON).
- 39 thèmes chromatiques, accessibilité WCAG AA.

### 4.5 Portée mondiale

- **Techniquement** : l'interface est prête pour un public international (45 langues, scripts non latins, RTL, formatage CLDR).
- **Dans les faits** : aucune mesure d'audience, aucun pays cible documenté et aucun retour d'utilisateurs n'est présent dans le dépôt. La portée mondiale est donc une capacité, pas encore un résultat.

### 4.6 En préparation

- **Verse Moments** : capacité de découverte de prédications YouTube liées aux versets, avec lecture par le lecteur officiel. Spécification (`docs/38`), Sprint 0 (`docs/39`) et domaine isolé (`src/domains/sermon-context/`) sont prêts. L'intégration à l'application attend la validation des décisions d'architecture et de conformité.

---

## 5. Points à compléter avant diffusion publique

1. Choisir le slogan officiel (section 1).
2. Compléter les traductions de l'interface, en priorité l'anglais (17 clés) et les langues les plus utilisées.
3. Clarifier les droits des traductions autres que LSG avant de les activer.
4. Confirmer la publication en magasins (signature iOS).
5. Définir le public cible et les pays prioritaires.
