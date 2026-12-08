# Ressources de traduction — audit structurel

Généré par `node scripts/design/audit-locale-resources.cjs`. Même filtre de namespaces que le runtime. Les manques utilisent le repli anglais : ils ne sont pas validés comme traductions. Une chaîne identique à l’anglais peut être un nom propre ou une traduction légitime. Les appels à clé dynamique ne sont pas recensés. Cet audit ne juge ni la justesse linguistique ni les glyphes ni le rendu.

| Langue | Clés présentes | Absentes vs EN | Chaînes vides | Variables divergentes | Identiques EN (signal seulement) |
|---|---:|---:|---:|---:|---:|
| fr | 2104 | 0 | 0 | 0 | 85 |
| en | 2087 | 0 | 0 | 0 | 0 |
| ar | 2128 | 12 | 0 | 0 | 13 |
| de | 2104 | 12 | 0 | 0 | 21 |
| zh | 2104 | 12 | 0 | 0 | 13 |
| es | 2110 | 12 | 0 | 0 | 17 |
| pt | 2110 | 12 | 0 | 0 | 16 |
| id | 2104 | 12 | 0 | 0 | 18 |
| ms | 2103 | 12 | 0 | 0 | 18 |
| vi | 2104 | 12 | 0 | 0 | 13 |
| hi | 2104 | 12 | 0 | 0 | 13 |
| sw | 2104 | 12 | 0 | 0 | 15 |
| ta | 2104 | 12 | 0 | 0 | 13 |
| te | 2104 | 12 | 0 | 0 | 12 |
| th | 2104 | 12 | 0 | 0 | 12 |
| tr | 2104 | 12 | 0 | 0 | 14 |
| ru | 2116 | 12 | 0 | 0 | 13 |
| ja | 2104 | 12 | 0 | 0 | 13 |
| ko | 2104 | 12 | 0 | 0 | 13 |
| he | 2110 | 12 | 0 | 0 | 13 |
| nl | 2104 | 12 | 0 | 0 | 30 |
| pl | 2116 | 12 | 0 | 0 | 16 |
| it | 2110 | 12 | 0 | 0 | 21 |
| fa | 2104 | 12 | 0 | 0 | 12 |
| bn | 2104 | 12 | 0 | 0 | 12 |
| ur | 2104 | 12 | 0 | 0 | 13 |
| am | 2104 | 12 | 0 | 0 | 13 |
| ne | 2104 | 12 | 0 | 0 | 13 |
| ha | 2104 | 12 | 0 | 0 | 13 |
| yo | 2104 | 12 | 0 | 0 | 13 |
| ku | 2104 | 12 | 0 | 0 | 13 |
| ps | 2104 | 12 | 0 | 0 | 12 |
| sd | 2104 | 12 | 0 | 0 | 12 |
| ml | 2104 | 12 | 0 | 0 | 12 |
| si | 2104 | 12 | 0 | 0 | 12 |
| km | 2104 | 12 | 0 | 0 | 13 |
| lo | 2104 | 12 | 0 | 0 | 13 |
| my | 2104 | 12 | 0 | 0 | 13 |
| zh-Hant | 2104 | 12 | 0 | 0 | 13 |
| fil | 2104 | 12 | 0 | 0 | 27 |
| ig | 2104 | 12 | 0 | 0 | 16 |
| tw | 2104 | 12 | 0 | 0 | 13 |
| so | 2104 | 12 | 0 | 0 | 14 |
| dz | 2104 | 12 | 0 | 0 | 13 |
| st | 2104 | 12 | 0 | 0 | 13 |

1453 clés littérales repérées dans les appels source ; 68 absentes du dictionnaire anglais de référence. La liste complète (fichiers concernés et variables) est dans `validation/locale-resources/results.json`. Les valeurs de repli données dans le code peuvent masquer ces absences ; elles ne constituent pas une traduction dans chaque langue.
