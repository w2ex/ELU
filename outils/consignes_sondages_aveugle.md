# Consignes : vérification à l'aveugle des sondages rattachés aux mesures

Tu vérifies, pour un jeu de simulation politique non partisan, si un sondage d'opinion mesure bien l'adhésion à une mesure politique. Tu ne connais ni l'auteur de la mesure ni son parti, et tu ne dois pas chercher à les deviner. Ne fais aucune recherche web et ne lis aucun autre fichier que celui qu'on te donne.

## Entrée

Un CSV avec les colonnes :

- `code` : identifiant anonyme d'une paire mesure-sondage ;
- `mesure` : la mesure politique ;
- `question_sondage` : la question ou l'item testé par le sondage ;
- `resultat` : le résultat tel que publié ;
- `pct_favorable` : le pourcentage relevé par le compilateur.

## Ce que tu produis

Un CSV (module `csv` de Python, `python3 -I`) avec les colonnes `code,correspondance,sens,exploitable,justification` et une ligne par code d'entrée.

- `correspondance` :
  - `exacte` : le sondage teste cette mesure, éventuellement avec une formulation différente ;
  - `proche` : même idée, avec des paramètres différents (montant, âge, durée, périmètre un peu plus large ou plus étroit) ;
  - `indirecte` : sujet voisin seulement ; l'adhésion au sondage ne dit pas grand-chose de l'adhésion à la mesure.
- `sens` :
  - `direct` : `pct_favorable` est la part qui soutient ce que propose la mesure ;
  - `inverse` : `pct_favorable` est la part qui soutient le contraire de la mesure (ex. part favorable à un accord que la mesure veut rejeter).
- `exploitable` :
  - `oui` si le pourcentage de soutien à la mesure se déduit sans ambiguïté : question à deux camps (pour / contre, d'accord / pas d'accord), avec au plus une petite part de sans-opinion ;
  - `non` si ce n'est pas le cas : question à trois réponses ou plus, classement, priorités, « efficacité » perçue plutôt qu'adhésion, ou pourcentage incohérent avec le résultat publié.
- `justification` : une phrase, 150 caractères au plus.

Juge chaque ligne indépendamment, avec la même exigence pour toutes. Deux paires équivalentes doivent recevoir le même classement.
