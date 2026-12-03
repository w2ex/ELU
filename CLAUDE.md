# CLAUDE.md

Jeu web de simulation politique **non partisan** sur la présidentielle 2027. Le joueur tranche des dossiers (arbres de décisions binaires) construits à partir des mesures de 13 candidats. Six indicateurs de 0 à 100 évoluent selon ses choix. Voir [README.md](README.md) pour le détail des fichiers et des règles du jeu.

## Exigence n° 1 : la neutralité politique

- **La notation de référence se fait à l'aveugle.** Toute nouvelle notation ou renotation de mesures suit [outils/consignes_aveugle.md](outils/consignes_aveugle.md). Le noteur ne voit que `code`, `mesure` et `chiffrage`, jamais le candidat ni le parti. Il ne fait pas de recherche web et ne lit aucun autre fichier du projet. Ne note jamais une mesure toi-même dans une session qui a vu le corpus : passe par un sous-agent auquel tu ne donnes que les consignes et un fichier d'entrée anonymisé.
- Les dossiers (`data/dossiers.json`) se construisent aussi à l'aveugle. Les questions et libellés doivent être formulés de façon neutre, sans suggérer la réponse.
- Deux mesures équivalentes doivent recevoir la même note, quel que soit leur auteur.
- Le jeu n'affiche jamais le candidat avant la décision du joueur. Toute modification de l'interface doit préserver cette règle.
- `data/impacts_mesures_passe1.csv` (première passe, non aveugle) ne sert qu'à la comparaison : ne t'en sers pas comme référence.

## Données

- `data/mesures_candidats.csv` : corpus, identifiants `M001`…, avec les sources. Statuts : `programme_officiel`, `declaration`, ou `retiree` pour une mesure abandonnée (on la garde, son traitement en jeu reste à décider).
- **Pour ajouter, modifier ou retirer des mesures, passe par le skill `/maj-mesures`** (`.claude/skills/maj-mesures/`). Il enchaîne recherche web, notation et placement à l'aveugle par des sous-agents, puis fiche de relecture et intégration après validation. Le nombre de mesures par candidat n'est pas plafonné : il se donne au lancement (`--nombre N`).
- `data/impacts_mesures.csv` : notes de -3 à +3 par indicateur, effet **si la mesure est acceptée**. Un refus applique l'effet inverse, plus un éventuel effet propre (`refus_indicateur`, `refus_valeur`).
- `data/dossiers.json` : arbres de décision. Un « non » applique l'inverse de l'effet moyen des feuilles situées sous la question.
- `data/matrice_themes.csv` : intensités par défaut par thème. Les 18 thèmes valides sont listés dans `outils/merge.py`.

Lis les CSV avec le module `csv` de Python, jamais par découpage sur les virgules : les champs contiennent des virgules et des guillemets.

## Démo web

- `web/engine.js` : logique pure, sans DOM, utilisable sous Node. `web/app.js` : interface. Pas de framework ni de dépendance, ni d'étape de build côté JS.
- **`web/data.js` est généré : ne le modifie jamais à la main.** Après toute modification de `data/dossiers.json`, `data/impacts_mesures.csv` ou `data/mesures_candidats.csv`, relance :

  ```sh
  python3 outils/build_data.py
  ```

- Règles de jeu actuelles, décidées par l'utilisateur : 50 tours ; indicateurs à 50 au départ, plafonnés à 100 ; défaite seulement quand un indicateur atteint 0 ; une unité d'impact vaut 2, 3 ou 4 points selon la difficulté. Ne les change pas sans qu'on te le demande.

## Outils

- Python 3, bibliothèque standard seulement. Lance les scripts qui lisent des données avec `python3 -I`.
- `outils/merge.py <dossier_parts> <sortie.csv>` : fusionne les CSV par candidat et contrôle leur qualité.

## Conventions

- Tout est en français : code, commentaires, messages, documentation.
- Les justifications et les textes affichés au joueur restent factuels et non militants.
