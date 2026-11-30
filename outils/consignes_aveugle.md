# Consignes : notation des impacts des mesures

Le contexte est un jeu de simulation politique **non partisan**. Le joueur incarne un candidat à la présidentielle 2027. À chaque tour, une mesure lui est proposée et il l'accepte ou la refuse. Six indicateurs, notés de 0 à 100, évoluent selon ses choix. Ton rôle est de proposer, pour chaque mesure, son impact **si elle est acceptée**. Un refus applique automatiquement l'effet inverse : tu n'as rien à faire pour ce cas.

## Format de sortie
Le fichier est un CSV en UTF-8, avec des guillemets doubles autour de tous les champs. L'en-tête doit être exactement :
code,mesure,budget,popularite,economie,cohesion_sociale,securite_defense,environnement,refus_indicateur,refus_valeur,justification,a_revoir

- Les six colonnes d'indicateurs contiennent un entier de -3 à +3 : le signe donne le sens de l'effet, la valeur absolue son intensité. 0 signifie « pas d'effet notable ». En jeu, une unité vaut 2 points.
- refus_indicateur et refus_valeur : à laisser **vides** par défaut. Ne remplis ces colonnes que si refuser la mesure a un effet propre, qui n'est pas simplement l'inverse de l'acceptation. Exemple : refuser une mesure demandée par une large majorité de la population. Dans ce cas, refus_indicateur prend un nom de colonne d'indicateur et refus_valeur un entier de -2 à +2. Ce cas doit rester rare.
- justification : 200 caractères au plus. Indique le mécanisme principal, et le chiffrage s'il existe.
- a_revoir : vide si la notation est solide. Sinon, liste séparée par « ; » des indicateurs dont la notation est discutable ou dépend de convictions politiques, suivie d'un mot d'explication. Exemple : « cohesion_sociale: effet contesté ; popularite: pas de sondage ».

## Intensité par défaut selon le thème
Le thème de chaque mesure n'est pas fourni : déduis-le de son intitulé.
L'ordre des valeurs est : budget, popularite, economie, cohesion_sociale, securite_defense, environnement. Pars de ces valeurs, puis ajuste chaque mesure selon son ampleur réelle. Une valeur peut passer à 0 si la mesure ne touche pas l'indicateur, ou monter jusqu'à 3. Un indicateur à 0 par défaut peut aussi devenir non nul si la mesure le justifie.

| Thème | Intensités par défaut |
|---|---|
| Économie | 1,1,3,1,0,1 |
| Fiscalité | 3,2,2,2,0,0 |
| Budget et dette | 3,2,2,1,0,0 |
| Travail et emploi | 1,2,2,2,0,0 |
| Retraites | 3,3,1,2,0,0 |
| Pouvoir d'achat et social | 2,2,1,3,0,0 |
| Santé | 2,2,0,2,0,0 |
| Éducation | 1,1,1,2,0,0 |
| Sécurité et justice | 1,2,0,1,3,0 |
| Immigration | 1,2,1,2,1,0 |
| Défense | 2,1,1,0,3,0 |
| Europe et international | 1,1,2,0,2,1 |
| Énergie et climat | 2,1,2,1,0,3 |
| Agriculture | 1,1,1,1,0,2 |
| Logement | 2,1,1,2,0,1 |
| Institutions | 0,2,0,2,0,0 |
| Numérique | 1,1,2,1,1,0 |
| Culture et société | 1,2,0,2,0,0 |

Repères pour l'intensité du **Budget**, sur le coût ou le gain annuel : moins de 2 Md€ → 1 ; de 2 à 15 Md€ → 2 ; plus de 15 Md€ → 3. Une mesure sans effet budgétaire notable vaut 0.

## Définition de chaque indicateur
- **budget** : effet sur le solde des finances publiques. Une recette ou une économie donne +, une dépense ou une perte de recette donne −.
- **economie** : effet attendu sur l'activité, la croissance, l'emploi ou la compétitivité, à court et moyen terme. Appuie-toi sur le consensus des évaluations économiques (OFCE, Institut Montaigne, IFRAP, Cour des comptes, OCDE, Banque de France…). Si les économistes sont nettement divisés, mets l'intensité à 1 et renseigne a_revoir.
- **cohesion_sociale** : effet sur les inégalités, le sentiment de justice, l'accès aux services et le lien social. Une mesure qui réduit les inégalités ou renforce l'accès aux droits donne +. Une mesure qui en crée ou qui stigmatise un groupe donne −. Cet indicateur est le plus exposé aux biais : dès qu'une mesure peut être jugée positive par les uns et négative par les autres, note a_revoir.
- **securite_defense** : effet sur la sécurité intérieure, l'ordre public, la capacité militaire, la souveraineté stratégique.
- **environnement** : effet sur les émissions, la biodiversité, les pollutions et la consommation de ressources.
- **popularite** : effet sur l'opinion publique dans son ensemble. Tu n'as **pas le droit de faire des recherches web**, pour que la notation reste à l'aveugle. Si tu connais un sondage, cite-le de mémoire en précisant « (de mémoire) ». Au-delà de 60 % d'adhésion, la note est positive ; en dessous de 40 %, elle est négative. Sans sondage connu, mets 0 ou une estimation prudente de ±1, et indique « popularite: pas de sondage » dans a_revoir.

## Règles de neutralité
1. **Notation à l'aveugle.** Tu ne connais pas l'auteur des mesures, et tu ne dois pas chercher à le deviner. Juge uniquement le contenu de l'intitulé. Si deux mesures sont équivalentes, elles doivent recevoir **exactement la même notation** : vérifie-le à la fin de ton travail. Pour le budget, utilise la colonne `chiffrage` quand elle est remplie : elle reprend les montants annoncés, qui sont parfois optimistes. Quand elle est vide, estime toi-même l'ordre de grandeur annuel.
2. Une mesure a presque toujours un coût quelque part. Méfie-toi des mesures notées entièrement positives ou entièrement négatives : c'est possible, mais il faut le justifier.
3. N'utilise pas la mention « effet contesté » pour éviter de te prononcer. Propose quand même un sens, puis signale ton doute dans a_revoir.
4. Écris les justifications de façon factuelle et non militante.

## Contrôles finaux
Avant de rendre le fichier, relis-le avec le module csv de Python (`python3 -I`). Vérifie qu'il contient toutes les lignes reçues, sans en ajouter ni en retirer. Vérifie aussi que chaque valeur est un entier compris entre -3 et +3.

## Accès aux fichiers
Tu ne dois lire que ce fichier de consignes et ton fichier d'entrée. N'ouvre, ne liste et ne recherche aucun autre fichier : ni dans le dossier de travail, ni dans le dossier du projet.
