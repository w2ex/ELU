# ELU

Données d'un jeu de simulation politique **non partisan** sur la présidentielle 2027.

Le joueur incarne un candidat. À chaque tour, le jeu lui propose une mesure issue des programmes et déclarations des candidats, et il l'accepte ou la refuse. Six indicateurs, notés de 0 à 100, évoluent selon ses choix :

| Indicateur | Ce qu'il mesure |
|---|---|
| `budget` | Solde des finances publiques |
| `popularite` | Opinion publique dans son ensemble |
| `economie` | Activité, croissance, emploi, compétitivité |
| `cohesion_sociale` | Inégalités, sentiment de justice, accès aux services, lien social |
| `securite_defense` | Sécurité intérieure, ordre public, capacité militaire, souveraineté |
| `environnement` | Émissions, biodiversité, pollutions, ressources |

Ce dépôt contient le corpus de mesures, leur notation, les outils qui servent à les produire et une première démo jouable.

## Démo

Ouvrir `web/index.html` dans un navigateur (aucun serveur nécessaire).

L'écran d'accueil propose deux modes :

- **Campagne** : le jeu décrit ci-dessous, avec indicateurs, victoire et défaite.
- **Exploration** : les dossiers des thèmes choisis (tous par défaut), dans un ordre aléatoire, avec les mêmes cartes et la révélation des candidats, mais sans indicateurs ni condition de fin. Après chaque dossier, le joueur peut continuer ou passer au **bilan**, qui présente :
  - le ou les candidats les plus proches de ses choix (tête du classement, avec un avertissement si le résultat repose sur moins de 3 mesures) ;
  - son taux d'accord avec chaque candidat, globalement puis par thème ;
  - le récapitulatif des mesures retenues, par thème, et des dossiers laissés en statu quo.

  Calcul des affinités (`Moteur.affinites`) : une mesure retenue compte comme un accord pour son candidat ; les autres mesures du même dossier (options non choisies, ou toutes en cas de statu quo) comptent comme un désaccord. Le taux affiché est accords ÷ mesures rencontrées ; le classement utilise un taux lissé (accords + 2) ÷ (rencontrées + 4), qui tire les petits échantillons vers 50 % et favorise les candidats dont le joueur a tranché davantage de mesures (constante `LISSAGE` de `web/engine.js`). Les ex æquo sont tous affichés.

  Dans le bilan, les barres d'affinité et l'encadré du candidat le plus proche prennent la couleur habituellement associée au parti de chaque candidat (table `COULEURS_PARTIS` de `web/app.js`). Ces couleurs n'apparaissent qu'une fois les décisions prises.

En mode Campagne :

- 50 tours ; à chaque tour, un **dossier** tiré au hasard parmi les 213 de `data/dossiers.json`.
- Un dossier est un arbre de questions binaires : la racine est un oui/non, les nœuds intermédiaires sont des choix entre deux options, les feuilles sont des mesures. Répondre « non » applique l'inverse de l'effet moyen des feuilles situées sous la question.
- Chaque question s'affiche sur une carte carrée qu'on fait glisser : à droite pour « Oui », à gauche pour « Non ». Pour un choix entre deux options, la gauche prend la première, la droite la seconde. On peut glisser au doigt ou à la souris, utiliser les flèches ← → du clavier, ou cliquer sur les boutons sous la carte. La carte de détail qui suit chaque décision se fait glisser de la même façon, d'un côté ou de l'autre, pour passer au dossier suivant (ou avec ← →, Entrée, ou le bouton).
- Les six indicateurs partent de 50 ; la partie est perdue dès que l'un d'eux atteint 0 (ils plafonnent à 100).
- La difficulté fixe la valeur d'une unité d'impact : 2, 3 ou 4 points.
- Le nom des candidats n'apparaît jamais pendant la décision. Une fois le dossier tranché, une carte révèle la ou les mesures retenues (candidat, parti, statut, chiffrage, justification des effets, lien vers la source), ou, en cas de statu quo, les mesures écartées. Les jauges s'animent en même temps.

Après toute modification de `data/dossiers.json` ou `data/impacts_mesures.csv`, régénérer les données du jeu :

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
  dossiers.json               Mesures regroupées en arbres de décision (213 dossiers)
  dossiers_a_relire.md        Fiche de relecture des dossiers à plusieurs feuilles
web/                          Démo jouable (voir ci-dessus)
outils/
  build_data.py               Génère web/data.js pour la démo
  merge.py                    Fusion et contrôle qualité des CSV par candidat
  consignes_aveugle.md        Consignes de notation à l'aveugle des impacts
```

### `data/mesures_candidats.csv`

382 mesures de 13 candidats : 30 par candidat, sauf Nathalie Arthaud (22). Colonnes :

| Colonne | Contenu |
|---|---|
| `id` | Identifiant `M001` à `M382` |
| `candidat`, `parti` | Auteur de la mesure |
| `theme` | Un des 18 thèmes de `matrice_themes.csv` |
| `mesure` | Intitulé court (120 caractères au plus) |
| `detail` | Précisions, chiffrage annoncé |
| `source_url`, `date_source` | Source consultée et date de publication |
| `statut` | `programme_officiel`, `declaration`, ou `retiree` pour une mesure abandonnée par le candidat (conservée) |

### `data/impacts_mesures.csv`

Une ligne par mesure, avec le même `id` que le corpus. Pour chaque indicateur, un entier de **-3 à +3** donne l'effet de la mesure **si elle est acceptée** (en jeu, une unité vaut 2 points). Un refus applique l'effet inverse, sauf si `refus_indicateur` et `refus_valeur` décrivent un effet propre au refus.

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

- Les sources vont de 2019 à novembre 2026 : certaines mesures peuvent avoir évolué depuis.
- Presque toutes les lignes de `impacts_mesures.csv` (380 sur 382) ont une mention `a_revoir`. La notation doit encore être relue par un humain avant d'être utilisée en jeu.
