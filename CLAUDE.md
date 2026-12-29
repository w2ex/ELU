# CLAUDE.md

Jeu web de simulation politique **non partisan** sur la présidentielle 2027. Le joueur tranche des dossiers (arbres de décisions binaires) construits à partir des mesures de 13 candidats. Six indicateurs de 0 à 100 évoluent selon ses choix. Voir [README.md](README.md) pour le détail des fichiers et des règles du jeu.

## Exigence n° 1 : la neutralité politique

- **La notation de référence se fait à l'aveugle.** Toute nouvelle notation ou renotation de mesures suit [outils/consignes_aveugle.md](outils/consignes_aveugle.md). Le noteur ne voit que `code`, `mesure` et `chiffrage`, jamais le candidat ni le parti. Il ne fait pas de recherche web et ne lit aucun autre fichier du projet. Ne note jamais une mesure toi-même dans une session qui a vu le corpus : passe par un sous-agent auquel tu ne donnes que les consignes et un fichier d'entrée anonymisé.
- Les dossiers (`data/dossiers.json`) se construisent aussi à l'aveugle. Les questions et libellés doivent être formulés de façon neutre, sans suggérer la réponse.
- Deux mesures équivalentes doivent recevoir la même note, quel que soit leur auteur.
- Le jeu n'affiche jamais le candidat avant la décision du joueur. Toute modification de l'interface doit préserver cette règle.
- Les événements (`data/evenements.json`) décrivent des situations génériques ou fictives, sans personne réelle ni parti, avec des réactions formulées sans suggérer la « bonne » réponse. Leurs effets se notent à l'aveugle : `outils/notation_evenements.py exporter`, puis un sous-agent qui ne reçoit que [outils/consignes_evenements.md](outils/consignes_evenements.md) et le fichier exporté, puis `importer`. Ne note jamais un événement toi-même. Deux événements qui ne diffèrent que par l'idéologie de leur auteur (ex. les deux attentats) doivent avoir les mêmes effets.
- `data/impacts_mesures_passe1.csv` (première passe, non aveugle) ne sert qu'à la comparaison : ne t'en sers pas comme référence.

## Données

- `data/mesures_candidats.csv` : corpus, identifiants `M001`…, avec les sources. Statuts : `programme_officiel`, `declaration`, ou `retiree` pour une mesure abandonnée (on la garde, son traitement en jeu reste à décider).
- **Pour ajouter, modifier ou retirer des mesures, passe par le skill `/maj-mesures`** (`.claude/skills/maj-mesures/`). Il enchaîne recherche web, notation et placement à l'aveugle par des sous-agents, puis fiche de relecture et intégration après validation. Le nombre de mesures par candidat n'est pas plafonné : il se donne au lancement (`--nombre N`).
- **Pour rechercher de nouveaux sondages et mettre à jour les notes de popularité, passe par le skill `/maj-sondage`** (`.claude/skills/maj-sondage/`) : recherche web non anonymisée (le chercheur voit le candidat et le parti, car des sondages les citent), vérification à l'aveugle, conversion mécanique, fiche de relecture, intégration après validation.
- `data/impacts_mesures.csv` : notes de -3 à +3 par indicateur (popularité de -6 à +3 quand elle vient des sondages : `outils/popularite_sondages.py`, à relancer après toute renotation, puis `build_data.py`), effet **si la mesure est acceptée**. Un refus applique l'effet inverse, plus un éventuel effet propre (`refus_indicateur`, `refus_valeur`).
- `data/mesures_equivalentes.json` : groupes de mesures équivalentes, repérés à l'aveugle. Elles partagent leurs sondages et ont la même note de popularité ; `outils/popularite_sondages.py` l'applique et signale les groupes à renoter à l'aveugle. À compléter, à l'aveugle, quand des mesures sont ajoutées, reformulées ou retirées.
- `data/dossiers.json` : arbres de décision. Un « non » applique l'inverse de l'effet moyen des feuilles situées sous la question.
- `data/evenements.json` : événements aléatoires (format décrit dans le README), avec conséquences différées (`declenche`, `suite`, `drapeaux`) et événements automatiques sous un seuil (`automatique`). Les événements de campagne ne touchent que la popularité.
- `data/scenarios_fin.json` : scénarios de défaite (une alerte, puis une fin), sans effet chiffré, donc sans notation. Mêmes règles de neutralité que les événements : ni personne réelle, ni parti, ni communauté, ni pays agresseur, ni politique mise en cause.
- `data/candidatures_retirees.json` : candidats qui ne se présentent plus (date, source). Leurs mesures restent en jeu ; la mention « candidature retirée » suit leur nom, après la décision seulement.
- `data/matrice_themes.csv` : intensités par défaut par thème. Les 18 thèmes valides sont listés dans `outils/merge.py`.

Lis les CSV avec le module `csv` de Python, jamais par découpage sur les virgules : les champs contiennent des virgules et des guillemets.

## Démo web

- `web/engine.js` : logique pure, sans DOM, utilisable sous Node. `web/app.js` : interface. Pas de framework ni de dépendance, ni d'étape de build côté JS.
- **`web/data.js` est généré : ne le modifie jamais à la main.** Après toute modification de `data/dossiers.json`, `data/impacts_mesures.csv`, `data/mesures_candidats.csv`, `data/evenements.json`, `data/scenarios_fin.json` ou `data/candidatures_retirees.json`, relance :

  ```sh
  python3 outils/build_data.py
  ```

- Règles de jeu actuelles, décidées par l'utilisateur : campagne de 20 tours puis mandat de 30 tours ; tous les dossiers où plusieurs candidats s'expriment sont disponibles, et 15 au plus par candidat, tirés au sort à chaque partie, parmi ceux où il est seul à s'exprimer (hors Exploration) ; indicateurs à 35 au départ, sauf la popularité à 20, plafonnés à 100 ; élu si la popularité atteint 50 à la fin de la campagne ; les 5 derniers tours de campagne forment le débat d'entre-deux-tours (popularité ×2, verdict avec bonus ou malus) ; la campagne ne tire que des dossiers qui touchent la popularité ; les mesures retenues en campagne sont des promesses, dont 10 au plus reviennent pendant le mandat à la place de dossiers (tenue : effets hors popularité + 2 ; rompue : -6, ou -10 si faite pendant le débat) ; en campagne, seule la popularité bouge, les autres effets vont au programme (modèle « promesses ») ; 4 événements aléatoires en campagne et 6 pendant le mandat (nombre fixe), en plus des conséquences différées et des événements automatiques ; défaite seulement quand un indicateur atteint 0, toujours précédée d'une alerte sous 10 (scénario tiré au sort, indicateur retenu à 1 tant que l'alerte n'a pas eu lieu) ; un seul niveau de difficulté : une unité d'impact d'une mesure vaut 2 points ; le gain de popularité d'un « non » est plafonné à +2 unités ; les effets des événements sont notés directement en points (±15 au plus en mandat, ±10 en campagne). Durées et seuils seront rééquilibrés à la fin. Ne les change pas sans qu'on te le demande.

## Outils

- Python 3, bibliothèque standard seulement. Lance les scripts qui lisent des données avec `python3 -I`.
- `outils/merge.py <dossier_parts> <sortie.csv>` : fusionne les CSV par candidat et contrôle leur qualité.

## Conventions

- Tout est en français : code, commentaires, messages, documentation.
- Les justifications et les textes affichés au joueur restent factuels et non militants.
