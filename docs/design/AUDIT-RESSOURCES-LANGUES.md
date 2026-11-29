# Ressources de traduction — audit structurel

Généré par `node scripts/design/audit-locale-resources.cjs`. Même filtre de namespaces que le runtime. Les manques utilisent le repli anglais : ils ne sont pas validés comme traductions. Une chaîne identique à l’anglais peut être un nom propre ou une traduction légitime. Les appels à clé dynamique ne sont pas recensés. Cet audit ne juge ni la justesse linguistique ni les glyphes ni le rendu.

| Langue | Clés présentes | Absentes vs EN | Chaînes vides | Variables divergentes | Identiques EN (signal seulement) |
|---|---:|---:|---:|---:|---:|
| fr | 1938 | 0 | 0 | 0 | 92 |
| en | 1921 | 0 | 0 | 0 | 0 |
| ar | 1974 | 0 | 0 | 0 | 14 |
| de | 1950 | 0 | 0 | 0 | 24 |
| zh | 1950 | 0 | 0 | 0 | 14 |
| es | 1956 | 0 | 0 | 0 | 18 |
| pt | 1956 | 0 | 0 | 0 | 21 |
| id | 1950 | 0 | 0 | 0 | 19 |
| ms | 1949 | 0 | 0 | 0 | 48 |
| vi | 1950 | 0 | 0 | 0 | 14 |
| hi | 1950 | 0 | 0 | 0 | 14 |
| sw | 1950 | 0 | 0 | 0 | 16 |
| ta | 1950 | 0 | 0 | 0 | 15 |
| te | 1950 | 0 | 0 | 0 | 13 |
| th | 1950 | 0 | 0 | 0 | 13 |
| tr | 1950 | 0 | 0 | 0 | 15 |
| ru | 1962 | 0 | 0 | 0 | 14 |
| ja | 1950 | 0 | 0 | 0 | 14 |
| ko | 1950 | 0 | 0 | 0 | 14 |
| he | 1956 | 0 | 0 | 0 | 15 |
| nl | 1950 | 0 | 0 | 0 | 41 |
| pl | 1962 | 0 | 0 | 0 | 18 |
| it | 1956 | 0 | 0 | 0 | 29 |
| fa | 1950 | 0 | 0 | 0 | 13 |
| bn | 1950 | 0 | 0 | 0 | 13 |
| ur | 1950 | 0 | 0 | 0 | 14 |
| am | 1950 | 0 | 0 | 0 | 14 |
| ne | 1950 | 0 | 0 | 0 | 14 |
| ha | 1950 | 0 | 0 | 0 | 14 |
| yo | 1950 | 0 | 0 | 0 | 14 |
| ku | 1950 | 0 | 0 | 0 | 14 |
| ps | 1950 | 0 | 0 | 0 | 14 |
| sd | 1950 | 0 | 0 | 0 | 13 |
| ml | 1950 | 0 | 0 | 0 | 13 |
| si | 1950 | 0 | 0 | 0 | 13 |
| km | 1950 | 0 | 0 | 0 | 14 |
| lo | 1950 | 0 | 0 | 0 | 14 |
| my | 1950 | 0 | 0 | 0 | 14 |
| zh-Hant | 1950 | 0 | 0 | 0 | 14 |
| fil | 1950 | 0 | 0 | 0 | 36 |
| ig | 1950 | 0 | 0 | 0 | 17 |
| tw | 1950 | 0 | 0 | 0 | 15 |
| so | 1950 | 0 | 0 | 0 | 15 |
| dz | 1388 | 562 | 0 | 0 | 14 |
| st | 1950 | 0 | 0 | 0 | 16 |

1326 clés littérales repérées dans les appels source ; 0 absentes du dictionnaire anglais de référence. La liste complète (fichiers concernés et variables) est dans `validation/locale-resources/results.json`. Les valeurs de repli données dans le code peuvent masquer ces absences ; elles ne constituent pas une traduction dans chaque langue.
