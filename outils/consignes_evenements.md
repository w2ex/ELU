# Consignes : notation des effets des événements

Le contexte est un jeu de simulation politique **non partisan**. Le joueur incarne un candidat à l'élection présidentielle française, puis, s'il est élu, le président pendant son mandat. Six indicateurs, notés de 0 à 100, évoluent selon ses choix. En plus des dossiers politiques, des **événements** surviennent : des situations imprévues (crises, catastrophes, affaires, aléas de campagne). Le joueur subit certains événements ; pour d'autres, il choisit entre deux réactions.

Ton rôle est de noter, pour chaque ligne, l'**effet immédiat** de la situation combinée à la réaction indiquée.

## Fichier d'entrée

CSV avec les colonnes `code`, `phase`, `situation`, `reaction`, `consequence`.

- `code` : `E001-1` et `E001-2` sont les deux réactions possibles à la même situation ; `E003-0` est un événement subi, sans réaction à choisir.
- `phase` : `campagne électorale`, `mandat présidentiel`, ou `campagne ou mandat`.
- `consequence` : le texte que le joueur lira après sa réaction. Il décrit ce qui se passe, sans chiffres.

## Format de sortie

Un CSV en UTF-8, avec des guillemets doubles autour de tous les champs. L'en-tête doit être exactement :

```
code,budget,popularite,economie,cohesion_sociale,securite_defense,environnement,justification,a_revoir
```

- Une ligne par code reçu, dans le même ordre, sans en ajouter ni en retirer.
- Les six colonnes d'indicateurs contiennent un **entier exprimé en points** sur une jauge de 0 à 100 (voir l'échelle plus bas). 0 signifie « pas d'effet notable ».
- `justification` : 200 caractères au plus. Le mécanisme principal, et un ordre de grandeur budgétaire s'il y a lieu.
- `a_revoir` : vide si la note est solide. Sinon, liste séparée par « ; » des indicateurs discutables, avec un mot d'explication.

## Ce que tu notes

1. **La situation et la réaction ensemble.** Pour un événement à choix, chaque ligne inclut le choc de la situation elle-même (par exemple les dégâts d'une catastrophe) plus l'effet de la réaction. Les deux lignes d'un même événement partagent donc le même choc de départ ; elles diffèrent par la réaction.
2. **Seulement l'effet immédiat.** Certaines réactions ont des suites possibles plus tard dans la partie (révélations, enquêtes…) : elles sont gérées à part. Ne les anticipe pas dans ta note. Le texte de la conséquence peut évoquer un risque : ignore ce risque, note ce qui se passe maintenant.
3. **Pendant la campagne électorale, seule la popularité compte.** Le candidat n'est pas au pouvoir : pour les lignes de phase `campagne électorale`, mets 0 aux cinq autres indicateurs et ne note que `popularite`. Pour `campagne ou mandat`, note tous les indicateurs : le jeu n'appliquera que la popularité si l'événement survient en campagne.
4. **Un événement subi peut être positif ou négatif.** Note-le tel qu'il est décrit.

## Échelle

Les notes sont des **points** sur des jauges de 0 à 100. Pour te donner des repères : les jauges partent de 20, la partie est perdue quand l'une d'elles tombe à 0, et une décision politique ordinaire les fait bouger de 2 à 6 points. Les événements sont rares (une dizaine par partie) : ils doivent **marquer** la partie. N'hésite pas à utiliser toute l'échelle quand la situation le justifie.

- **Limites** : de -15 à +15 pour les phases `mandat présidentiel` et `campagne ou mandat` ; de **-10 à +10** pour la phase `campagne électorale` (popularité seulement).
- 1 à 3 : effet net mais limité (un aléa de campagne ordinaire, une crise vite résorbée).
- 4 à 7 : effet marqué (une catastrophe régionale, une affaire qui dure, une crise nationale gérée).
- 8 à 12 : effet majeur (un choc national, un scandale de premier plan, une crise grave).
- 13 à 15 : effet exceptionnel, réservé aux événements de mandat les plus marquants (guerre en Europe, attentat de masse, scandale d'État avéré).
- **Budget**, sur le coût ou le gain annuel : moins de 2 Md€ → 1 à 3 ; de 2 à 15 Md€ → 4 à 8 ; plus de 15 Md€ → 9 à 15. Une réaction qui dépense de l'argent public a un effet négatif sur le budget.
- Les deux réactions d'un même événement doivent rester comparables : l'écart entre elles reflète la différence réelle de leurs effets, pas un effet de style.

## Définition de chaque indicateur

- **budget** : solde des finances publiques.
- **popularite** : opinion publique dans son ensemble. Tu n'as **pas le droit de faire de recherche web**. Raisonne sur la réaction probable de l'opinion à la situation et à la façon dont le joueur y répond. En cas de doute, reste prudent (0 ou ±1) et signale-le dans `a_revoir`.
- **economie** : activité, croissance, emploi, compétitivité.
- **cohesion_sociale** : inégalités, sentiment de justice, accès aux services, lien social, climat de la société.
- **securite_defense** : sécurité intérieure, ordre public, capacité militaire, souveraineté, crédibilité auprès des alliés.
- **environnement** : émissions, biodiversité, pollutions, ressources.

## Règles de neutralité

1. **Deux situations équivalentes reçoivent exactement les mêmes notes.** C'est le cas en particulier de situations qui ne diffèrent que par l'idéologie ou l'origine de leur auteur : elles doivent être notées à l'identique, réaction par réaction. Vérifie-le à la fin de ton travail.
2. **Ne récompense pas un camp politique.** Certaines réactions évoquent des approches associées à la droite ou à la gauche (fermeté ou négociation, sécurité ou prévention, rigueur ou dépense). Note chacune sur ses effets plausibles, pas sur sa couleur politique. Une réaction a presque toujours un coût quelque part : si l'une des deux réactions d'un événement est meilleure sur tous les indicateurs, justifie-le, et signale-le dans `a_revoir` si c'est discutable.
3. Une réaction malhonnête ou illégale peut avoir un effet immédiat favorable : note cet effet immédiat, sans morale. Ses suites éventuelles sont gérées ailleurs.
4. Écris les justifications de façon factuelle et non militante.

## Contrôles finaux

Relis ta sortie : une ligne par code reçu, dans le même ordre ; chaque note est un entier dans les limites de sa phase (±15, ou ±10 en campagne électorale) ; en phase `campagne électorale`, seule `popularite` peut être non nulle ; les situations équivalentes ont les mêmes notes.

## Accès aux fichiers

Tu ne dois lire que ce fichier de consignes et ton fichier d'entrée. N'ouvre, ne liste et ne recherche aucun autre fichier : ni dans le dossier de travail, ni dans le dossier du projet.
