---
name: maj-mesures
description: Étend ou met à jour la liste des mesures des candidats — recherche web, classement par thème, notation à l'aveugle, placement dans les dossiers, puis intégration après validation et régénération de web/data.js.
argument-hint: "[candidat ...] [--nombre N]"
disable-model-invocation: true
---

# Mise à jour des mesures des candidats

Arguments reçus : `$ARGUMENTS`

- Les noms de candidats (tels qu'écrits dans `data/mesures_candidats.csv`) limitent la mise à jour à ces candidats. Sans nom, tous les candidats sont traités. Un nom absent du corpus est un nouveau candidat.
- `--nombre N` : nombre de mesures actives attendu par candidat. Sans cette option, pas d'objectif chiffré : on cherche les nouveautés, modifications et abandons.

S'il y a une ambiguïté (nom mal orthographié, nouveau candidat non annoncé), demande avant de lancer la recherche.

## Règle absolue : l'aveugle

La notation et le placement sont faits par des agents qui **ne connaissent pas l'auteur** des mesures. Pour que cela tienne :

- Ne donne aux agents `noteur-aveugle` et `placeur-dossiers` **que** les chemins indiqués ci-dessous. Ne leur cite jamais un candidat, un parti, un identifiant `M…` ni un autre fichier du projet, et ne résume pas le contexte politique.
- `etat.json` contient la table de correspondance code ↔ identifiant : ne le transmets à aucun agent.
- Ne corrige jamais toi-même une note ou un placement : tu as vu les candidats. Si une sortie est invalide, relance l'agent sur le même lot en lui citant seulement les erreurs du script.

Les scripts sont dans `${CLAUDE_SKILL_DIR}/scripts` et se lancent avec `python3 -I`. Dans la suite, `S` désigne ce dossier et `T` le dossier de travail.

## Étapes

### 1. Préparer le dossier de travail

`T = travail/maj-AAAA-MM-JJ` (date du jour ; ajoute un suffixe s'il existe déjà). `travail/` est ignoré par git.

```sh
python3 -I S/extraire.py T [candidat ...]
```

Le script écrit `T/connues/<slug>.csv` et affiche slug, parti et nombre de mesures par candidat.

### 2. Recherche

Lance un agent `chercheur-mesures` par candidat, **en parallèle** (plusieurs appels dans le même message). Donne à chacun : nom, parti, chemin de `T/connues/<slug>.csv`, nombre attendu s'il est fixé, chemin de sortie `T/recherche/<slug>.csv`.

Quand ils ont fini, relaie à l'utilisateur leurs comptes rendus en quelques lignes : volumes par candidat, sources douteuses, hésitations.

### 3. Contrôle et anonymisation

```sh
python3 -I S/preparer.py T
```

- **Erreurs** : rien n'est préparé. Corrige les CSV de recherche (tu peux le faire toi-même : ils ne sont pas aveugles) ou relance le chercheur concerné, puis relance le script.
- **Avertissements NEUTRALITÉ** : un nom de candidat ou de parti figure dans un intitulé ou un chiffrage. Reformule le champ dans le CSV de recherche, sauf faux positif évident (« marine nationale »), puis relance le script.

### 4. Notation à l'aveugle

Pour chaque `T/notation/lot_NN.csv`, lance un agent `noteur-aveugle`, en parallèle, avec seulement :

- consignes : `outils/consignes_aveugle.md`
- entrée : `T/notation/lot_NN.csv`
- sortie : `T/notation/lot_NN_notes.csv`

### 5. Placement dans les dossiers

Lance un agent `placeur-dossiers` avec seulement :

- dossiers : `T/dossiers/dossiers.json`
- mesures à placer : `T/dossiers/mesures.csv`
- sortie : `T/dossiers/sortie.json`

Les étapes 4 et 5 sont indépendantes : lance-les dans le même message.

### 6. Contrôle et fiche de relecture

```sh
python3 -I S/integrer.py T
```

En cas d'erreurs, relance l'agent concerné sur son seul fichier, en lui citant les erreurs, puis relance le script. Quand il passe, il écrit `T/fiche_relecture.md`.

### 7. Validation par l'utilisateur

**Arrête-toi ici.** Présente un résumé : ajouts, modifications et retraits par candidat, dossiers créés ou modifiés, mesures `a_revoir`, avertissements. Donne le chemin de la fiche de relecture et demande la validation.

L'utilisateur peut demander des corrections :
- sur une mesure (intitulé, source, thème, retrait à annuler) : modifie le CSV de recherche, puis reprends à l'étape 3 ;
- sur une note ou un dossier : relance l'agent aveugle concerné avec la remarque formulée sans référence à l'auteur, puis reprends à l'étape 6.

### 8. Intégration

Seulement après accord explicite :

```sh
python3 -I S/integrer.py T --appliquer
```

Le script met à jour `data/mesures_candidats.csv`, `data/impacts_mesures.csv` et `data/dossiers.json`, puis régénère `web/data.js`. Montre ensuite `git diff --stat`. Ne commite pas sans qu'on te le demande.

## Bon à savoir

- Une modification remplace la mesure et sa note ; l'historique est dans git.
- Un retrait passe la mesure au statut `retiree` sans la supprimer : elle reste dans son dossier et dans le jeu tant qu'on n'a pas décidé comment traiter ces mesures.
- Si `data/` a changé entre la préparation et l'intégration, `integrer.py` refuse : reprends à l'étape 3.
