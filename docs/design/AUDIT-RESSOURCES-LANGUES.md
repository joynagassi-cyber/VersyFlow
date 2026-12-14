# Ressources de traduction — audit structurel

Généré par `node scripts/design/audit-locale-resources.cjs`. Même filtre de namespaces que le runtime. Les manques utilisent le repli anglais : ils ne sont pas validés comme traductions. Une chaîne identique à l’anglais peut être un nom propre ou une traduction légitime. Les appels à clé dynamique ne sont pas recensés. Cet audit ne juge ni la justesse linguistique ni les glyphes ni le rendu.

| Langue  | Clés présentes | Absentes vs EN | Chaînes vides | Variables divergentes | Identiques EN (signal seulement) |
| ------- | -------------: | -------------: | ------------: | --------------------: | -------------------------------: |
| fr      |           2095 |              0 |             0 |                     0 |                               84 |
| en      |           2078 |              0 |             0 |                     0 |                                0 |
| ar      |           2131 |              0 |             0 |                     0 |                               13 |
| de      |           2107 |              0 |             0 |                     0 |                               21 |
| zh      |           2107 |              0 |             0 |                     0 |                               13 |
| es      |           2113 |              0 |             0 |                     0 |                               17 |
| pt      |           2113 |              0 |             0 |                     0 |                               16 |
| id      |           2107 |              0 |             0 |                     0 |                               18 |
| ms      |           2106 |              0 |             0 |                     0 |                               18 |
| vi      |           2107 |              0 |             0 |                     0 |                               13 |
| hi      |           2107 |              0 |             0 |                     0 |                               13 |
| sw      |           2107 |              0 |             0 |                     0 |                               15 |
| ta      |           2107 |              0 |             0 |                     0 |                               13 |
| te      |           2107 |              0 |             0 |                     0 |                               12 |
| th      |           2107 |              0 |             0 |                     0 |                               12 |
| tr      |           2107 |              0 |             0 |                     0 |                               14 |
| ru      |           2119 |              0 |             0 |                     0 |                               13 |
| ja      |           2107 |              0 |             0 |                     0 |                               13 |
| ko      |           2107 |              0 |             0 |                     0 |                               13 |
| he      |           2113 |              0 |             0 |                     0 |                               13 |
| nl      |           2107 |              0 |             0 |                     0 |                               30 |
| pl      |           2119 |              0 |             0 |                     0 |                               16 |
| it      |           2113 |              0 |             0 |                     0 |                               21 |
| fa      |           2107 |              0 |             0 |                     0 |                               12 |
| bn      |           2107 |              0 |             0 |                     0 |                               12 |
| ur      |           2107 |              0 |             0 |                     0 |                               13 |
| am      |           2107 |              0 |             0 |                     0 |                               13 |
| ne      |           2107 |              0 |             0 |                     0 |                               13 |
| ha      |           2107 |              0 |             0 |                     0 |                               13 |
| yo      |           2107 |              0 |             0 |                     0 |                               13 |
| ku      |           2107 |              0 |             0 |                     0 |                               13 |
| ps      |           2107 |              0 |             0 |                     0 |                               12 |
| sd      |           2107 |              0 |             0 |                     0 |                               12 |
| ml      |           2107 |              0 |             0 |                     0 |                               12 |
| si      |           2107 |              0 |             0 |                     0 |                               12 |
| km      |           2107 |              0 |             0 |                     0 |                               13 |
| lo      |           2107 |              0 |             0 |                     0 |                               13 |
| my      |           2107 |              0 |             0 |                     0 |                               13 |
| zh-Hant |           2107 |              0 |             0 |                     0 |                               13 |
| fil     |           2107 |              0 |             0 |                     0 |                               27 |
| ig      |           2107 |              0 |             0 |                     0 |                               16 |
| tw      |           2107 |              0 |             0 |                     0 |                               13 |
| so      |           2107 |              0 |             0 |                     0 |                               14 |
| dz      |           2107 |              0 |             0 |                     0 |                               13 |
| st      |           2107 |              0 |             0 |                     0 |                               13 |

1444 clés littérales repérées dans les appels source ; 68 absentes du dictionnaire anglais de référence. La liste complète (fichiers concernés et variables) est dans `validation/locale-resources/results.json`. Les valeurs de repli données dans le code peuvent masquer ces absences ; elles ne constituent pas une traduction dans chaque langue.
