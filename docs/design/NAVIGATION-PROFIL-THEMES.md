# Accueil arrondi, profil avec couverture et navigation mobile

## Livré

- Toutes les surfaces de l’accueil reprennent les tokens de rayon/matière, en mobile **et** desktop, y compris le passage et la reprise. Le lecteur biblique n’est pas recardé.
- Onglet Profil des paramètres : couverture panoramique locale par défaut, avatar superposé, bouton de couverture, galerie locale immédiate, import JPEG/PNG/WebP (limite 8 Mo, réduction à 1600 px puis JPEG), recherche Wikimedia Commons et attribution persistante pour les images distantes. L’identité et ses commandes restent sur une surface opaque, jamais directement sur la photo.
- Couverture enregistrée localement par propriétaire du profil de compte. Aucun envoi de photo personnelle au service de recherche. Une indisponibilité réseau laisse les choix locaux accessibles. Un manque de stockage préserve l’ancienne couverture et affiche l’erreur **dans** la modale.
- Desktop : personnalisation retirée des paramètres et du hub ; la sidebar ne dépend plus des anciennes préférences de visibilité. La route historique de personnalisation reste valide mais explique qu’elle est réservée au mobile.
- Mobile : cinq raccourcis visibles et un sixième bouton **Plus**. Le panneau superposé affiche les raccourcis activés au-delà des cinq premiers, plus Réglages en permanence, et l’accès à l’organisation. Suppression du QuickDock redondant dans la coquille.
- Accueil et Bible verrouillés aux positions 1 et 2, non désactivables, sans poignée. Les autres raccourcis peuvent être ajoutés, retirés et réordonnés. La croix retire seulement le raccourci, jamais une page ni ses données.
- Poignée conventionnelle à six points : toucher puis choisir une ligne, insertion à la fin, glisser-déposer à la souris, flèches clavier. État sélectionné annoncé et ordre persisté.
- Catalogue : **56 destinations autonomes**, plus **20 entrées contextuelles** répertoriées avec leur point d’entrée. Les écrans de résultat/détail qui exigent un verset, un identifiant ou une session ne deviennent pas des liens nus cassés. Test de couverture des routes publiques du routeur ; aliases, onboarding, auth et outils dev exclus de l’organisation.
- Migration : les anciennes préférences d’onglets/menu restent lisibles pour compatibilité ; la nouvelle liste `mobilePaths` est indépendante et normalisée. Les réglages restent accessibles même retirés des raccourcis personnalisés.

## API d’images : décision et sécurité

- [Documentation officielle Unsplash](https://unsplash.com/documentation) consultée : inscription/clé d’application nécessaires, attribution et hotlinking obligatoires. Pas de fausse « API sans clé » ajoutée et aucun secret demandé ou embarqué.
- [MediaWiki CORS](https://www.mediawiki.org/wiki/API:Cross-site_requests) et [métadonnées Commons](https://commons.wikimedia.org/wiki/Commons:Machine-readable_data) : recherche publique anonyme avec `origin=*`, sans cookies ni SDK.
- Une requête publique réelle à `commons.wikimedia.org/w/api.php` a répondu avec des fichiers, vignettes, auteurs et licences lors de la recherche documentaire. Le service côté navigateur emploie `generator=search`, namespace 6, `imageinfo` et `extmetadata`.
- Résultats proposés : images raster paysage, domaines Wikimedia autorisés, licence explicitement reconnue (CC BY, CC BY-SA, CC0, domaine public), métadonnées de restriction exclues. Texte d’auteur extrait en texte brut, jamais injecté en HTML. Le lien de source et la licence restent accessibles après sélection ; le recadrage est indiqué.
- Recherche à l’ouverture de la modale et à la soumission de mots-clés ; requêtes annulées au changement/fermeture, timeout 12 s. Information visible sur la transmission à Wikimedia.
- **Limite d’accès** : les requêtes Internet du navigateur sandbox sont restreintes. La recherche distante complète, son chargement CDN et les quotas fournisseur ne sont donc pas certifiés de bout en bout dans la preview. Sont vérifiés séparément : réponse publique via l’outil de consultation, parsing/filtrage par tests, requête sans identifiants, annulation, et comportement navigateur en panne réseau. Les couvertures locales/importées fonctionnent dans la preview sans ce service.

## Thèmes et lisibilité

L’audit initial a trouvé de vrais contrastes insuffisants sur certaines palettes sépia/roses, et une règle d’accent qui recolorait le libellé actif de la barre. Corrections centrales : encre secondaire proche de l’encre principale, retrait de l’opacité du petit texte du passage, encre de surface pour l’onglet actif et les sélecteurs de paramètres, textes secondaires du rail renforcés. Les surfaces textuelles internes restent opaques, le verre est réservé au panneau/nav ; les couleurs d’accent demeurent pilotées par le thème.

Un autre défaut a été corrigé : `--app-bg-image` est une propriété enregistrée avec la valeur initiale `none`, donc son fallback `var(--theme-image)` ne s’appliquait pas. Le mode image est maintenant relié explicitement à la photo dans le shell, avec voile, au lieu de la cacher derrière son fond. Le mode de transparence réduite/contraste élevé conserve le shell opaque.

### Étendue réelle de la matrice

- **39 palettes**, clair et sombre demandés, avec fond uni puis dégradé pour chacun des quatre presets glass : net, équilibre, doux et opaque.
- **133 fonds image**, clair et sombre, profil glass net, sur la palette Blue Enterprise.
- Chaque cas à **390 et 893 px** : **1 312 compositions** appliquées par le vrai store et ThemeManager dans Chromium, pas par une imitation CSS.
- Mesures sur les textes secondaires de l’accueil, petits textes du passage et libellés de la barre : aucun contraste calculé sous **4,69:1**, aucun débordement documentaire détecté, rayon du passage 14 px.
- Méthode : couleurs calculées par le navigateur, composition alpha des fonds/encres et opacités ancestrales. Les transitions sont neutralisées pendant les mesures pour comparer des états stabilisés. Cette mesure n’est **pas** une analyse pixel par pixel de chaque photo ou gradient sous tous les glyphes, ni une certification exhaustive de toutes les pages. Les captures complètent les mesures sur des compositions représentatives.
- Les 133 images ne sont pas croisées avec les 39 palettes et tous les réglages continus : ce produit cartésien n’est pas présenté comme testé. Les surfaces opaques et tokens partagés limitent cette dépendance, mais n’autorisent pas à promettre toute combinaison possible sans mesure.

## Vérifications et preuves

- Suite design : **108 fichiers / 756 tests réussis** ; après les dernières corrections ciblées, **5 fichiers / 39 tests réussis** (navigation, couvertures, adaptation thématique, icônes, paramètres).
- TypeScript, build mock, ESLint ciblé et `git diff --check` réussis.
- Chromium 320 / 390 / 893 / 1440 px, clair/sombre : six boutons mobiles par défaut, cibles ≥48 px même à 320 px, ajout d’une destination, réorganisation tactile par sélection, persistance après rechargement, Réglages dans Plus, aucune personnalisation desktop, sélection/persistance de couverture, pas de pageerror ni débordement documentaire.
- Test navigateur séparé : réseau distant indisponible avec choix locaux utilisables, import réel + compression + rechargement, quota de stockage simulé préservant l’ancienne couverture, fermeture par Échap.
- Douze compositions supplémentaires image/glass (net/doux/opaque × clair/sombre × mobile/tablette) : l’image est réellement présente dans le style du shell, captures accueil/profil/Plus et absence de débordement horizontal.

### Captures et résultats bruts

Dossier [validation/navigation-profile](validation/navigation-profile/) :

- [Accueil desktop](validation/navigation-profile/accueil-light-1440.png) · [Profil mobile sombre](validation/navigation-profile/profil-dark-390.png) · [Plus](validation/navigation-profile/plus-light-390.png) · [Organisation](validation/navigation-profile/organiser-light-390.png).
- [Image + glass net, tablette](validation/navigation-profile/image-net-light-893.png) · [Profil + image, sombre](validation/navigation-profile/profil-image-net-dark-390.png).
- `behavior.json`, `cover-errors.json`, `theme-audit.json` : résultats et mesures bruts.
- `behavior.cjs`, `cover-errors.cjs`, `theme-audit.cjs`, `theme-shots.cjs` : scripts de reproduction depuis la racine (preview 3002 ; audit dynamique Vite 3003).
- État avant : captures historiques `validation/inset-after/accueil-light-opaque-893.png` et `validation/inset-after/formulaire-light-opaque-390.png` du lot précédent (pas de nouvelle reconstruction artificielle d’un « avant »).

## Fichiers du lot

- Catalogue : `src/domains/navigation/catalog.ts`, `src/store/ui-store.ts`.
- Navigation : `NavigationEditor.tsx`, `BottomTabs.tsx`, `DragHandle.tsx`, `PageIcon.tsx`, `DesktopRail.tsx`, `MobileShell.tsx`, export d’icônes partagé.
- Profil : `src/components/profile/ProfileCover.tsx`, `src/services/cover-images.ts`.
- Paramètres : `app/(tabs)/settings.tsx`, `app/settings/{index,navigation}.tsx`.
- Matière/lisibilité : `src/styles/globals.css` ; nouvelles chaînes FR/EN dans les namespaces existants.
- Tests : catalogue, couvertures et contrats de navigation/paramètres existants mis à jour pour le nouveau comportement demandé (plus de switches de personnalisation, plus de QuickDock, pas de visibilité personnalisable desktop).
- Ce rapport, preuves et entrée de suivi. Aucune nouvelle dépendance.

## Risques / non fait

Pas de test sur appareil physique avec encoche et clavier système. Pas de déploiement distant. Pas de certification globale WCAG de chaque route, chaque état de jeu et chaque composition arbitraire ; aucun tel résultat n’est inventé. Le chantier distinct du surlignage et de la barre d’actions du lecteur n’est pas inclus.
