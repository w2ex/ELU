---
name: maj-sondage
description: Refait une passe de recherche des sondages d'opinion sur les mesures des candidats, vérifie à l'aveugle les sondages trouvés, convertit les résultats en notes de popularité (-6 à +3), met à jour les dossiers éligibles à la campagne et régénère web/data.js après validation.
argument-hint: "[--tout | --themes \"Thème\" ... | --ids M001 ...] [--anciennete MOIS] [--taille N]"
disable-model-invocation: true
---

# Mise à jour des sondages et des notes de popularité

Arguments reçus : `$ARGUMENTS`

Sélection des mesures à rechercher (transmise telle quelle à `preparer.py`) :

- sans option : mesures **à revoir**, c'est-à-dire sans sondage retenu par la conversion, ou dont le sondage retenu le plus récent a plus de `--anciennete` mois (24 par défaut) ;
- `--tout` : toutes les mesures du corpus. C'est coûteux : environ 32 lots de 12 mesures. Annonce le nombre de lots et d'agents et **demande confirmation** avant de lancer la recherche ;
- `--themes "Thème A" …` : tous les thèmes cités, pour tous les candidats ;
- `--ids M001 …` : une liste précise, par exemple après l'ajout de mesures par /maj-mesures.

**Neutralité.** Ne restreins jamais une passe à un seul candidat : l'effort de recherche doit rester égal entre candidats. Si l'utilisateur le demande, explique pourquoi et propose les thèmes ou les identifiants concernés.

## Règles

- **Le chercheur ne voit pas les candidats.** Les fichiers de lot ne contiennent que `id`, `theme`, `mesure` et `detail`. Ne lui cite ni candidat ni parti.
- **La vérification se fait à l'aveugle.** L'agent `verificateur-sondages` ne reçoit que les trois chemins de `T/verif/` indiqués plus bas. Ne lui transmets jamais `cle.csv`, `etat.json` ni aucun identifiant `M…`.
- **Tu ne juges pas toi-même** la correspondance, le sens ou l'exploitabilité d'un sondage : tu as vu les candidats. Si une sortie est invalide, relance l'agent en citant seulement les erreurs du script.
- La conversion en points est **mécanique** et se fait par [outils/popularite_sondages.py](../../../outils/popularite_sondages.py) : 55 à 65 % de soutien donnent 0, puis un point par tranche de 8 points de pourcentage, de -6 à +3. Ne change pas ce barème sans que l'utilisateur le demande.

Les scripts sont dans `${CLAUDE_SKILL_DIR}/scripts` et se lancent depuis la racine du projet avec `python3 -I`. Dans la suite, `S` désigne ce dossier et `T` le dossier de travail.

## Étapes

### 1. Préparer les lots

`T = travail/sondages-AAAA-MM-JJ` (date du jour ; ajoute un suffixe s'il existe déjà). `travail/` est ignoré par git.

```sh
python3 -I S/preparer.py T [options]
```

Le script écrit `T/recherche/lot_NN.csv` (mesures du lot, un seul thème par lot) et `T/recherche/connus_NN.csv` (sondages déjà connus pour ces mesures). Il affiche les lots et la répartition par candidat.

### 2. Recherche

Lance un agent `chercheur-sondages` par lot. Donne à chacun :

- l'entrée `T/recherche/lot_NN.csv` ;
- les sondages connus `T/recherche/connus_NN.csv` ;
- la sortie `T/recherche/resultat_NN.csv` ;
- le budget : **55 recherches web au plus**.

Le quota de recherche web est d'environ 200 requêtes, partagé entre les agents lancés dans le même tour. Lance donc **3 agents au plus à la fois** (plusieurs appels dans un même message) et attends qu'ils aient fini avant la vague suivante.

Si un agent signale que le quota s'est épuisé, relance-le plus tard sur son lot. N'accepte pas un lot à moitié recherché : l'effort doit être égal entre mesures.

Relaie ensuite à l'utilisateur, en quelques lignes, les comptes rendus des agents : couverture par lot, sources inaccessibles, chiffres douteux.

### 3. Contrôle et préparation de la vérification

```sh
python3 -I S/preparer_verif.py T
```

- **Erreurs** : rien n'est écrit. Corrige le CSV de résultats, ce que tu peux faire toi-même pour un format, une date ou une URL. Ou relance le chercheur sur son lot. Puis relance le script.
- **« Résultat vide »** : le retrait des résultats par électorat a tout effacé. Remets le chiffre global dans `T/verif/entree.csv`, sans rien changer d'autre.

### 4. Vérification à l'aveugle

Lance un agent `verificateur-sondages` avec seulement :

- consignes : `T/verif/consignes.md` ;
- entrée : `T/verif/entree.csv` ;
- sortie : `T/verif/sortie.csv`.

Au-delà d'environ 350 paires, découpe l'entrée en plusieurs fichiers (même en-tête), lance un agent par fichier, puis concatène les sorties dans `T/verif/sortie.csv`.

### 5. Simulation et fiche de relecture

```sh
python3 -I S/integrer.py T
```

Le script reporte la vérification, simule la conversion et écrit `T/fiche_relecture.md`. La fiche contient :

- la répartition des notes ;
- la moyenne de popularité par candidat, avant et après ;
- la liste des notes modifiées ;
- les **dossiers de campagne qui entrent ou sortent**, puisque la campagne ne tire que les dossiers dont une feuille touche la popularité ;
- les sondages écartés par le vérificateur.

### 6. Validation par l'utilisateur

**Arrête-toi ici.** Présente un résumé :

- nombre de mesures recherchées ;
- notes modifiées, avec les plus gros écarts ;
- évolution des moyennes par candidat ;
- dossiers de campagne entrants et sortants ;
- points fragiles : sources de presse, commanditaires engagés, dates inconnues, questions jugées « proches » mais de portée différente.

Donne le chemin de la fiche et demande la validation.

Si l'utilisateur conteste un classement, relance le vérificateur sur la seule paire concernée. Formule sa remarque sans référence à l'auteur de la mesure, puis reprends l'étape 5. S'il conteste un sondage, corrige `T/recherche/resultat_NN.csv` ou relance le chercheur, puis reprends à l'étape 3.

### 7. Intégration

Seulement après accord explicite :

```sh
python3 -I S/integrer.py T --appliquer
```

Le script effectue trois opérations :

- il remplace `data/sondages_mesures.csv` ;
- il met à jour la popularité dans `data/impacts_mesures.csv`, en gardant la note à l'aveugle d'origine dans `data/popularite_sondages.csv` ;
- il régénère `web/data.js`. Le tirage des dossiers de campagne, calculé par le moteur à partir des effets, en tient compte automatiquement.

Montre ensuite `git diff --stat`. Ne commite pas sans qu'on te le demande.

## Bon à savoir

- Si `data/` change entre la préparation et l'intégration, les scripts refusent de continuer. Recommence alors dans un nouveau dossier de travail.
- Après une renotation par /maj-mesures, il suffit de relancer `python3 -I outils/popularite_sondages.py` : une note modifiée à la main ou par le noteur aveugle devient la nouvelle note à l'aveugle de référence.
- Les sondages antérieurs à 2022 sont ignorés par la conversion. Une date de terrain inconnue est acceptée.
