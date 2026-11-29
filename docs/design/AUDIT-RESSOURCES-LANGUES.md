# Ressources de traduction — audit structurel

Généré par `node scripts/design/audit-locale-resources.cjs`. Même filtre de namespaces que le runtime. Les manques utilisent le repli anglais : ils ne sont pas validés comme traductions. Une chaîne identique à l’anglais peut être un nom propre ou une traduction légitime. Les appels à clé dynamique ne sont pas recensés. Cet audit ne juge ni la justesse linguistique ni les glyphes ni le rendu.

| Langue | Clés présentes | Absentes vs EN | Chaînes vides | Variables divergentes | Identiques EN (signal seulement) |
|---|---:|---:|---:|---:|---:|
| fr | 1962 | 0 | 0 | 0 | 82 |
| en | 1945 | 0 | 0 | 0 | 0 |
| ar | 1998 | 0 | 0 | 0 | 13 |
| de | 1974 | 0 | 0 | 0 | 21 |
| zh | 1974 | 0 | 0 | 0 | 13 |
| es | 1980 | 0 | 0 | 0 | 17 |
| pt | 1980 | 0 | 0 | 0 | 16 |
| id | 1974 | 0 | 0 | 0 | 18 |
| ms | 1973 | 0 | 0 | 0 | 18 |
| vi | 1974 | 0 | 0 | 0 | 13 |
| hi | 1974 | 0 | 0 | 0 | 13 |
| sw | 1974 | 0 | 0 | 0 | 15 |
| ta | 1974 | 0 | 0 | 0 | 13 |
| te | 1974 | 0 | 0 | 0 | 12 |
| th | 1974 | 0 | 0 | 0 | 12 |
| tr | 1974 | 0 | 0 | 0 | 14 |
| ru | 1986 | 0 | 0 | 0 | 13 |
| ja | 1974 | 0 | 0 | 0 | 13 |
| ko | 1974 | 0 | 0 | 0 | 13 |
| he | 1980 | 0 | 0 | 0 | 13 |
| nl | 1974 | 0 | 0 | 0 | 29 |
| pl | 1986 | 0 | 0 | 0 | 16 |
| it | 1980 | 0 | 0 | 0 | 21 |
| fa | 1974 | 0 | 0 | 0 | 12 |
| bn | 1974 | 0 | 0 | 0 | 12 |
| ur | 1974 | 0 | 0 | 0 | 13 |
| am | 1974 | 0 | 0 | 0 | 13 |
| ne | 1974 | 0 | 0 | 0 | 13 |
| ha | 1974 | 0 | 0 | 0 | 13 |
| yo | 1974 | 0 | 0 | 0 | 13 |
| ku | 1974 | 0 | 0 | 0 | 13 |
| ps | 1974 | 0 | 0 | 0 | 12 |
| sd | 1974 | 0 | 0 | 0 | 12 |
| ml | 1974 | 0 | 0 | 0 | 12 |
| si | 1974 | 0 | 0 | 0 | 12 |
| km | 1974 | 0 | 0 | 0 | 13 |
| lo | 1974 | 0 | 0 | 0 | 13 |
| my | 1974 | 0 | 0 | 0 | 13 |
| zh-Hant | 1974 | 0 | 0 | 0 | 13 |
| fil | 1974 | 0 | 0 | 0 | 27 |
| ig | 1974 | 0 | 0 | 0 | 16 |
| tw | 1974 | 0 | 0 | 0 | 13 |
| so | 1974 | 0 | 0 | 0 | 14 |
| dz | 1974 | 0 | 0 | 0 | 13 |
| st | 1974 | 0 | 0 | 0 | 13 |

1330 clés littérales repérées dans les appels source ; 0 absentes du dictionnaire anglais de référence. La liste complète (fichiers concernés et variables) est dans `validation/locale-resources/results.json`. Les valeurs de repli données dans le code peuvent masquer ces absences ; elles ne constituent pas une traduction dans chaque langue.
