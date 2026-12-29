# Moi, président 2027

Jeu de simulation politique **non partisan** sur la présidentielle 2027.

Le joueur incarne un candidat. À chaque tour, le jeu lui propose une mesure issue des programmes et déclarations des candidats, et il l'accepte ou la refuse. Six indicateurs, notés de 0 à 100, évoluent selon ses choix :

| Indicateur | Ce qu'il mesure |
|---|---|
| `budget` | Solde des finances publiques |
| `popularite` | Opinion publique dans son ensemble |
| `economie` | Activité, croissance, emploi, compétitivité |
| `cohesion_sociale` | Inégalités, sentiment de justice, accès aux services, lien social |
| `securite_defense` | Sécurité intérieure, ordre public, capacité militaire, souveraineté |
| `environnement` | Affiché « Écologie » : émissions, biodiversité, pollutions, ressources |

Ce dépôt contient le corpus de mesures, leur notation, les outils qui servent à les produire et une première démo jouable.

## Démo

Ouvrir `web/index.html` dans un navigateur (aucun serveur nécessaire).

L'écran d'accueil met en avant le mode Campagne et mandat ; l'Exploration y est un simple lien, et un bouton la propose aussi à la fin d'une partie. Les deux modes :

- **Campagne et mandat** : le jeu décrit ci-dessous, avec indicateurs, élection, victoire et défaite.
- **Exploration** : les dossiers des thèmes choisis (tous par défaut), dans un ordre aléatoire, avec les mêmes cartes et la révélation des candidats, mais sans indicateurs ni condition de fin. Après chaque dossier, le joueur peut continuer ou passer au **bilan**, qui présente :
  - le ou les candidats les plus proches de ses choix (tête du classement, avec un avertissement si le résultat repose sur moins de 3 mesures) ;
  - son taux d'accord avec chaque candidat, globalement puis par thème ;
  - le récapitulatif des mesures retenues, par thème, et des dossiers laissés en statu quo.

  Calcul des affinités (`Moteur.affinites`) : une mesure retenue compte comme un accord pour son candidat ; les autres mesures du même dossier (options non choisies, ou toutes en cas de statu quo) comptent comme un désaccord. Le taux affiché est accords ÷ mesures rencontrées ; le classement utilise un taux lissé (accords + 2) ÷ (rencontrées + 4), qui tire les petits échantillons vers 50 % et favorise les candidats dont le joueur a tranché davantage de mesures (constante `LISSAGE` de `web/engine.js`). Les ex æquo sont tous affichés.

  Dans le bilan, les barres d'affinité et l'encadré du candidat le plus proche prennent la couleur habituellement associée au parti de chaque candidat (table `COULEURS_PARTIS` de `web/app.js`). Ces couleurs n'apparaissent qu'une fois les décisions prises.

Dans les deux modes, la carte d'un dossier et celle de sa résolution portent un liseré de la couleur du thème, avec une icône à côté de son nom (table `THEMES` de `web/app.js`, à compléter si un thème est ajouté). Le liseré est en tirets pour les engagements de campagne. Les événements n'ont pas de thème : ils gardent leur carte violette, avec une icône de cloche.

En mode Campagne et mandat :

- Une carte d'ouverture (`CARTE_INTRO` dans `web/app.js`) pose le contexte et rappelle le geste ; elle ne compte pas comme un tour.
- La partie se joue en deux phases. À chaque tour, un **dossier** tiré au hasard parmi les 345 de `data/dossiers.json` ; un dossier ne revient pas d'une phase à l'autre.
- Au début de chaque partie, le jeu garde tous les dossiers où plusieurs candidats s'expriment. Parmi ceux où un candidat est **seul à s'exprimer**, il en tire au sort **15 au plus par candidat** (`CONFIG.dossiersSeulParCandidat`, fonction `echantillonner` de `web/engine.js`). L'Exploration n'est pas concernée.
  - **Campagne** (20 tours) : les réponses sont des promesses. Seul leur effet sur la popularité s'applique ; les effets sur les cinq autres indicateurs s'accumulent dans le **programme** du joueur, sans être appliqués. La campagne ne tire donc que des dossiers dont au moins une mesure touche la popularité (289 sur 345) ; le mandat tire parmi tous les dossiers restants.
  - **Débat d'entre-deux-tours** : les 5 derniers tours de la campagne (16 à 20). Une carte l'ouvre ; ses 5 dossiers sont des annonces faites en direct, dont l'effet sur la popularité est **doublé**. Aucun autre événement ne l'interrompt. Une carte de verdict le conclut, d'après la somme des effets de popularité des 5 réponses (en unités, avant doublement) : débat gagné à partir de +3 (bonus de popularité), perdu à -1 ou moins (malus), nul entre les deux. Réglages : `CONFIG.campagne.debat`.
  - **Soir d'élection** : le joueur est élu si sa popularité atteint 50 à la fin du 20e tour. Une carte textuelle raconte la victoire ou la défaite (`CARTES_ELECTION` dans `web/app.js`), avec une pluie de confettis en cas de victoire (`CONFETTIS`). Une carte de prise de fonction (`CARTE_INVESTITURE`) ouvre ensuite le mandat, sans compter comme un tour. En cas de défaite, la partie s'arrête (« Élection perdue »).
  - **Bilan de fin de partie** : à la fin du mandat ou en cas d'échec (popularité à 0, élection perdue, mandat interrompu), l'écran de fin reprend le bilan du mode Exploration : candidat le plus proche, affinités avec chaque candidat et par thème, mesures retenues. Il porte sur toute la partie ; une promesse revenue pendant le mandat ne compte qu'une fois, avec la dernière décision (tenue ou rompue).
  - **Mandat** (30 tours) : les décisions agissent sur les six indicateurs. La partie est gagnée si le mandat va à son terme : une carte de victoire (`CARTE_VICTOIRE` dans `web/app.js`) le marque avant le bilan.
  - **Engagements** : chaque mesure retenue en campagne devient une promesse (un statu quo n'engage à rien). Au soir de l'élection, 10 promesses au plus sont choisies, celles du débat en priorité ; chacune prend la place d'un dossier du mandat, à un tour tiré au hasard. **Tenir** la promesse applique les effets de la mesure sur les cinq autres indicateurs (la popularité, déjà gagnée en campagne, ne compte pas deux fois) et rapporte +2 en popularité ; la **rompre** coûte -6 en popularité, -10 pour une promesse du débat. Ces points sont identiques pour toutes les promesses, quel que soit leur contenu. Le bilan de fin compte les promesses tenues, rompues et non abordées. Réglages : `CONFIG.mandat.engagements`.
  - **Événements** : un nombre fixe d'événements aléatoires par phase (4 en campagne, 6 pendant le mandat), placés à des tours tirés au hasard. Un événement s'affiche sur une carte avant le dossier du tour, sans compter comme un tour : il est soit subi, soit tranché entre deux réactions. En campagne, il ne touche que la popularité. S'y ajoutent, hors quota :
    - les **conséquences différées** : une réaction peut déclencher un événement de suite, tout de suite ou quelques tours plus tard, éventuellement pendant le mandat ;
    - les **événements automatiques** : ils peuvent survenir dès qu'un indicateur passe sous un seuil (canicule si l'environnement est bas, alerte sur la dette si le budget est bas…), au plus un par tour ;
    - les **alertes de fin** (`data/scenarios_fin.json`), décrites plus bas.
  - Ces réglages se trouvent dans `CONFIG.campagne` et `CONFIG.mandat` de `web/engine.js`. Prévu ensuite : l'équilibrage d'ensemble.
- Un dossier est un arbre de questions binaires : la racine est un oui/non, les nœuds intermédiaires sont des choix entre deux options, les feuilles sont des mesures. Répondre « non » applique l'inverse de l'effet moyen des feuilles situées sous la question ; le gain de popularité d'un refus est toutefois plafonné à +2 unités (`CONFIG.plafondRefusPopularite`).
- Chaque question s'affiche sur une carte carrée qu'on fait glisser : à droite pour « Oui », à gauche pour « Non ». Pour un choix entre deux options, la gauche prend la première, la droite la seconde. Au repos, la carte s'incline légèrement toutes les 4 secondes, d'un côté puis de l'autre, en montrant la réponse correspondante, pour inviter au geste (`INVITATION` dans `web/app.js` ; désactivé si le système demande de réduire les animations). On peut glisser au doigt ou à la souris, utiliser les flèches ← → du clavier, ou cliquer sur les boutons sous la carte. La carte de détail qui suit chaque décision se fait glisser de la même façon, d'un côté ou de l'autre, pour passer au dossier suivant (ou avec ← →, Entrée, ou le bouton).
- En jeu, chaque indicateur est un anneau autour d'une icône : orange à partir de 30, rouge à partir de 15, et pulsation sous le seuil d'alerte (10). Pendant la campagne, un repère marque les 50 de popularité à atteindre. Sur téléphone, les noms sont raccourcis (`NOMS_COURTS` dans `web/app.js`). Une variation s'affiche en chevrons, sans chiffre : un jusqu'à 3 points, deux de 4 à 7, trois à partir de 8 (`ampleur` dans `web/app.js`) ; elle est annoncée en toutes lettres aux lecteurs d'écran.
- Les indicateurs partent de 35, sauf la popularité qui part de 20 ; la partie est perdue dès que l'un d'eux atteint 0, en campagne comme pendant le mandat (ils plafonnent à 100). Une alerte précède toujours cette fin (voir « Scénarios de fin »).
- Un seul niveau de difficulté : une unité d'impact d'une mesure vaut 2 points.
- Le nom des candidats n'apparaît jamais pendant la décision. Une fois le dossier tranché, une carte révèle la ou les mesures retenues (candidat, parti, statut, chiffrage, justification des effets, lien vers la source), ou, en cas de statu quo, les mesures écartées. Les jauges s'animent en même temps.

### Événements (`data/evenements.json`)

Le catalogue compte 36 événements : 9 de campagne, 8 de mandat, 7 automatiques, 8 suites et 4 cartes du débat d'entre-deux-tours. Leurs effets sont notés à l'aveugle (voir plus bas). Champs :

| Champ | Contenu |
|---|---|
| `id`, `titre`, `texte` | Identifiant (`E001`…) et textes affichés |
| `phase` | `campagne`, `mandat` ou `toutes` |
| `type` | `subi` (un `effet` unique) ou `choix` (deux `options`, la première à gauche, la seconde à droite) |
| `effet` | Effet en **points** par indicateur, par exemple `{"popularite": 6, "budget": -4}` : de -15 à +15 pendant le mandat, de -10 à +10 en campagne (popularité seulement). |
| `consequence` | Texte affiché après la réaction |
| `drapeaux` | Marques posées par la réaction (ex. `financement_etranger`), utilisables dans les conditions d'autres événements |
| `declenche` | Conséquence différée : `{"delai": [min, max], "probabilite": 0.9, "parmi": [{"id": "E101", "poids": 1}]}`. Le délai se compte en tours ; si l'événement visé appartient à l'autre phase, il attend cette phase |
| `suite` | `true` : l'événement n'est jamais tiré au hasard, il ne survient que déclenché par un autre. Un délai de `[0, 0]` le présente aussitôt |
| `automatique` | Probabilité (ex. `0.3`) qu'il survienne à chaque tour où ses conditions de seuil sont remplies, hors quota ; il n'est alors jamais tiré au hasard |
| `conditions` | Facultatif : `tours` (rang dans la phase), `seuils` (tous requis, ex. `{"budget": "<15"}`), `un_seuil` (au moins un), `drapeaux` requis, `sans` (drapeaux exclus) |
| `justification`, `a_revoir` | Remplis par la notation à l'aveugle, pour chaque réaction |
| `systeme` | Événement déclenché par le moteur lui-même : `debut_debat`, `debat_gagne`, `debat_nul`, `debat_perdu`. Toujours avec `suite: true` |
| `poids`, `unique` | Fréquence relative du tirage (1 par défaut) ; `unique: false` autorise un événement à revenir |

`drapeaux`, `declenche` et `consequence` se placent dans chaque option d'un événement à choix, ou à la racine d'un événement subi. `outils/build_data.py` contrôle le fichier (identifiants, échelle, effets de campagne, suites existantes, seuils) et s'arrête en cas d'erreur.

Les seuils des événements automatiques (15) sont fixés sous la valeur de départ des indicateurs (35) : un indicateur « bas » est un indicateur qui a nettement reculé. Ils seront revus à l'équilibrage.

### Scénarios de fin (`data/scenarios_fin.json`)

Une défaite se raconte en deux temps. Quand un indicateur passe sous 10 (`CONFIG.seuilAlerte`), une carte d'**alerte** annonce une catastrophe ; s'il tombe ensuite à 0, une carte de **fin** en donne le dénouement, puis vient le bilan. Le fichier compte 19 scénarios : trois par indicateur pour le mandat, et un pour la popularité pendant la campagne. Champs : `id` (`F01`…), `indicateur`, `phase` (`campagne` ou `mandat`), `alerte` et `fin` (`titre`, `texte`).

- Le scénario est tiré au sort à l'alerte et conservé jusqu'à la fin de la partie. L'alerte n'a lieu qu'une fois par indicateur et par phase, même si l'indicateur remonte puis redescend.
- L'alerte est garantie : tant qu'elle n'a pas eu lieu, l'indicateur s'arrête à 1. Au tour où elle survient, les autres événements ne peuvent pas non plus le faire tomber à 0 : le joueur tranche au moins un dossier après avoir été prévenu.
- Aucune alerte n'interrompt le débat d'entre-deux-tours : sans alerte préalable, la popularité y reste à 1 au minimum, et c'est l'élection qui départage.
- Ces cartes n'ont aucun effet sur les indicateurs : il n'y a rien à noter à l'aveugle. Les textes ne désignent ni personne réelle, ni parti, ni communauté, ni pays agresseur, et n'attribuent la crise à aucune politique.

### Notation des effets des événements

Les textes et la mécanique (seuils, suites, probabilités) s'écrivent dans `data/evenements.json` ; les effets sont notés à l'aveugle par un noteur qui ne voit que les consignes et les textes :

```sh
python3 -I outils/notation_evenements.py exporter entree.csv   # une ligne par réaction, sans les notes
# le noteur suit outils/consignes_evenements.md et écrit notes.csv
python3 -I outils/notation_evenements.py importer notes.csv    # contrôle et report dans data/evenements.json
# pour ne (re)noter que quelques événements : exporter entree.csv E021 E022, puis importer notes.csv --partiel
python3 outils/build_data.py
```

Après toute modification de `data/dossiers.json`, `data/impacts_mesures.csv`, `data/evenements.json` ou `data/scenarios_fin.json`, régénérer les données du jeu :

```sh
python3 outils/build_data.py   # écrit web/data.js
```

Fichiers : `web/engine.js` (logique du jeu, sans DOM), `web/app.js` (interface), `web/style.css`.

## Contenu

```
data/
  mesures_candidats.csv       Corpus des mesures, avec leurs sources
  matrice_themes.csv          Intensités par défaut de chaque indicateur, par thème
  impacts_mesures_passe1.csv  Première passe de notation des impacts
  impacts_mesures.csv         Notation retenue (deuxième passe, à l'aveugle)
  dossiers.json               Mesures regroupées en arbres de décision (345 dossiers)
  evenements.json             Événements aléatoires, automatiques et conséquences différées
  candidatures_retirees.json  Candidats qui ne se présentent plus : mesures gardées, mention « candidature retirée » après la décision
  scenarios_fin.json          Scénarios de défaite : alerte puis fin, par indicateur
  dossiers_a_relire.md        Fiche de relecture des dossiers à plusieurs feuilles
  sondages_mesures.csv        Sondages d'opinion testant les mesures (décembre 2026), avec la vérification à l'aveugle
  popularite_sondages.csv     Note de popularité issue des sondages et note à l'aveugle d'origine, par mesure
  mesures_equivalentes.json   Groupes de mesures équivalentes, repérés à l'aveugle : même note de popularité dans un groupe
web/                          Démo jouable (voir ci-dessus)
  methode.html                Méthode, limites et mentions légales (chiffres à mettre à jour avec le corpus)
  icone.svg, icone-180.png    Icône du site
  partage.png                 Image d'aperçu pour les partages
outils/
  visuels/                    Sources SVG de partage.png et icone-180.png (export avec Inkscape)
  build_data.py               Génère web/data.js pour la démo
  merge.py                    Fusion et contrôle qualité des CSV par candidat
  consignes_aveugle.md        Consignes de notation à l'aveugle des impacts
  consignes_evenements.md     Consignes de notation à l'aveugle des effets des événements
  notation_evenements.py      Export des événements pour le noteur, import de ses notes
```

### `data/mesures_candidats.csv`

703 mesures de 13 candidats, de 22 (Nathalie Arthaud) à 93 (Bruno Retailleau) par candidat : le nombre n'est pas plafonné. Colonnes :

| Colonne | Contenu |
|---|---|
| `id` | Identifiant `M001` à `M703` |
| `candidat`, `parti` | Auteur de la mesure |
| `theme` | Un des 18 thèmes de `matrice_themes.csv` |
| `mesure` | Intitulé court (120 caractères au plus) |
| `detail` | Précisions, chiffrage annoncé |
| `source_url`, `date_source` | Source consultée et date de publication |
| `statut` | `programme_officiel`, `declaration`, ou `retiree` pour une mesure abandonnée par le candidat (conservée) |

### `data/impacts_mesures.csv`

Une ligne par mesure, avec le même `id` que le corpus. Pour chaque indicateur, un entier de **-3 à +3** donne l'effet de la mesure **si elle est acceptée** (en jeu, une unité vaut 2 points). Exception : la popularité va de **-6 à +3** pour les mesures notées d'après les sondages. `python3 -I outils/popularite_sondages.py` la calcule à partir de `data/sondages_mesures.csv` : sondages classés « exacte » ou « proche » et jugés exploitables par une vérification à l'aveugle ([outils/consignes_sondages_aveugle.md](outils/consignes_sondages_aveugle.md)), réalisés en 2022 ou après ; médiane des plus récents ; 55-65 % de soutien donne 0, puis un point par tranche de 8 points de pourcentage, de -6 à +3. Les mesures équivalentes (`data/mesures_equivalentes.json`) partagent leurs sondages, donc leur note ; un sondage écarté pour l'une d'elles ne compte pour aucune. Les autres mesures gardent leur note à l'aveugle. Le skill `/maj-sondage` refait une passe de recherche et met ces notes à jour. Un refus applique l'effet inverse, avec un gain de popularité plafonné à +2, sauf si `refus_indicateur` et `refus_valeur` décrivent un effet propre au refus.

Les autres colonnes :

- `justification` : mécanisme principal et chiffrage, en 200 caractères au plus ;
- `a_revoir` : indicateurs dont la note est discutable ou dépend de convictions politiques, à relire par un humain.

`impacts_mesures_passe1.csv` a le même format. On le garde pour comparer les deux passes.

## Méthode de notation

La notation suit [outils/consignes_aveugle.md](outils/consignes_aveugle.md). Les grands principes :

- **À l'aveugle** : le noteur ne voit que l'intitulé et le chiffrage, pas le candidat. Deux mesures équivalentes doivent recevoir exactement la même note.
- **Point de départ par thème** : chaque thème a des intensités par défaut ([data/matrice_themes.csv](data/matrice_themes.csv)), ajustées ensuite selon l'ampleur réelle de la mesure.
- **Repères budgétaires**, sur le coût ou le gain annuel : moins de 2 Md€ → 1 ; de 2 à 15 Md€ → 2 ; plus de 15 Md€ → 3.
- **Popularité sans recherche web** : un sondage n'est cité que de mémoire et signalé comme tel. Sans sondage connu, la note reste prudente (0 ou ±1) et la mesure est marquée `a_revoir`.
- **Neutralité** : les justifications sont factuelles, et les notes douteuses sont signalées plutôt qu'évitées.

## Utilisation

### Mettre à jour les mesures avec Claude Code

```
/maj-mesures [candidat ...] [--nombre N]
```

Le skill (`.claude/skills/maj-mesures/`) enchaîne :

1. **Recherche web** par un agent `chercheur-mesures` par candidat : mesures nouvelles, modifiées ou abandonnées, avec leur thème et leur source. `--nombre N` fixe le nombre de mesures actives attendu par candidat.
2. **Contrôle et anonymisation** (`preparer.py`) : format, thèmes, sources, doublons, noms de candidats ou de partis dans les champs lus par les agents aveugles. Les mesures reçoivent des codes aléatoires.
3. **Notation à l'aveugle** par des agents `noteur-aveugle`, qui ne voient que les consignes et un lot anonymisé.
4. **Placement à l'aveugle** dans les dossiers par un agent `placeur-dossiers`.
5. **Fiche de relecture** (`integrer.py`) : ajouts, modifications et retraits avec sources et notes, dossiers avant et après.
6. **Intégration après validation** (`integrer.py --appliquer`) : mise à jour de `data/` et régénération de `web/data.js`.

Une modification remplace la mesure et sa note (l'historique est dans git). Un retrait passe la mesure au statut `retiree`. Les fichiers intermédiaires restent dans `travail/`, ignoré par git.

### Fusionner les CSV par candidat

```sh
python3 outils/merge.py <dossier_parts> data/mesures_candidats.csv
```

`<dossier_parts>` contient un fichier par candidat (`le_pen.csv`, `melenchon.csv`, etc.), avec les colonnes du corpus sauf `id`. Le script :

- attribue les identifiants dans l'ordre des candidats défini dans `ORDER` ;
- signale les fichiers manquants, les doublons, les thèmes et statuts inconnus, les sources sans URL et les intitulés trop longs ;
- affiche la répartition par candidat, thème et statut.

Il ne demande que la bibliothèque standard de Python 3.

### Noter les impacts

C'est ce que fait `/maj-mesures` à l'étape 3. À la main : on donne à un noteur (humain ou modèle) les consignes et un fichier d'entrée qui ne contient que les colonnes `code`, `mesure` et `chiffrage`, sans le nom du candidat. Sa sortie est ensuite rattachée au corpus par l'identifiant.

## État des données

- Les sources vont de 2019 à décembre 2026 (sites officiels des candidats consultés le 29 décembre 2026) : certaines mesures peuvent avoir évolué depuis.
- Presque toutes les lignes de `impacts_mesures.csv` (700 sur 703) ont une mention `a_revoir`. La notation doit encore être relue par un humain avant d'être utilisée en jeu.
