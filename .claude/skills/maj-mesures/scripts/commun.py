"""Constantes et fonctions partagées par preparer.py et integrer.py."""
import csv
import hashlib
import json
import os
from pathlib import Path

ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[4]).resolve()
DATA = ROOT / "data"

IND = ["budget", "popularite", "economie", "cohesion_sociale", "securite_defense", "environnement"]
COLS_CORPUS = ["id", "candidat", "parti", "theme", "mesure", "detail", "source_url", "date_source", "statut"]
COLS_IMPACTS = ["id", "candidat", "theme", "mesure"] + IND + ["refus_indicateur", "refus_valeur", "justification", "a_revoir"]
COLS_RECHERCHE = ["action", "id", "candidat", "parti", "theme", "mesure", "detail", "chiffrage",
                  "source_url", "date_source", "statut"]
COLS_NOTATION_ENTREE = ["code", "mesure", "chiffrage"]
COLS_NOTATION_SORTIE = ["code", "mesure"] + IND + ["refus_indicateur", "refus_valeur", "justification", "a_revoir"]
ACTIONS = {"ajout", "modification", "retrait"}
STATUTS = {"programme_officiel", "declaration"}
STATUT_RETIRE = "retiree"
THEMES = ["Économie", "Fiscalité", "Budget et dette", "Travail et emploi", "Retraites",
          "Pouvoir d'achat et social", "Santé", "Éducation", "Sécurité et justice", "Immigration",
          "Défense", "Europe et international", "Énergie et climat", "Agriculture", "Logement",
          "Institutions", "Numérique", "Culture et société"]
LONGUEUR_MAX_MESURE = 120


FICHIERS_DATA = ["mesures_candidats.csv", "impacts_mesures.csv", "dossiers.json"]


def empreintes():
    """Empreinte des fichiers de data/ modifiés par l'intégration."""
    return {f: hashlib.sha256((DATA / f).read_bytes()).hexdigest() for f in FICHIERS_DATA}


def lire_csv(chemin):
    with Path(chemin).open(encoding="utf-8-sig", newline="") as fh:
        reader = csv.DictReader(fh)
        return reader.fieldnames or [], [{k: (v or "").strip() for k, v in r.items()} for r in reader]


def ecrire_csv(chemin, colonnes, lignes, tout_entre_guillemets=False):
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    with chemin.open("w", encoding="utf-8", newline="") as fh:
        quoting = csv.QUOTE_ALL if tout_entre_guillemets else csv.QUOTE_MINIMAL
        w = csv.DictWriter(fh, fieldnames=colonnes, quoting=quoting, extrasaction="ignore")
        w.writeheader()
        w.writerows(lignes)


def lire_json(chemin):
    return json.loads(Path(chemin).read_text(encoding="utf-8"))


def ecrire_json(chemin, obj, indent=1):
    Path(chemin).parent.mkdir(parents=True, exist_ok=True)
    Path(chemin).write_text(json.dumps(obj, ensure_ascii=False, indent=indent), encoding="utf-8")


def feuilles(node):
    """Toutes les feuilles sous un nœud de dossier."""
    if "feuille" in node:
        return [node["feuille"]]
    if node.get("type") == "oui_non":
        return feuilles(node["oui"])
    return [f for o in node["options"] for f in feuilles(o["suite"])]


def remplacer_mesures(node, fonction):
    """Copie d'un nœud où chaque identifiant de mesure m est remplacé par fonction(m)."""
    if "feuille" in node:
        f = node["feuille"]
        return {"feuille": {"libelle": f["libelle"], "mesures": [fonction(m) for m in f["mesures"]]}}
    if node.get("type") == "oui_non":
        return {"type": "oui_non", "question": node["question"], "oui": remplacer_mesures(node["oui"], fonction)}
    return {"type": "choix", "question": node["question"],
            "options": [{"libelle": o["libelle"], "suite": remplacer_mesures(o["suite"], fonction)}
                        for o in node["options"]]}


def erreurs_structure(node, chemin="racine", racine=True):
    """Liste des écarts d'un nœud au format de data/dossiers.json."""
    err = []
    if not isinstance(node, dict):
        return [f"{chemin} : nœud invalide"]
    if "feuille" in node:
        if racine:
            err.append(f"{chemin} : la racine doit être une question oui/non")
        f = node["feuille"]
        if not isinstance(f, dict) or not str(f.get("libelle", "")).strip():
            err.append(f"{chemin} : feuille sans libellé")
        elif not isinstance(f.get("mesures"), list) or not f["mesures"]:
            err.append(f"{chemin} : feuille sans mesure")
        return err
    t = node.get("type")
    if racine and t != "oui_non":
        err.append(f"{chemin} : la racine doit être de type oui_non")
    if not str(node.get("question", "")).strip():
        err.append(f"{chemin} : question vide")
    if t == "oui_non":
        err += erreurs_structure(node.get("oui"), chemin + ".oui", False)
    elif t == "choix":
        opts = node.get("options")
        if not isinstance(opts, list) or len(opts) != 2:
            err.append(f"{chemin} : un choix doit avoir exactement deux options")
        else:
            for i, o in enumerate(opts):
                if not str(o.get("libelle", "")).strip():
                    err.append(f"{chemin}.options[{i}] : libellé vide")
                err += erreurs_structure(o.get("suite"), f"{chemin}.options[{i}]", False)
    else:
        err.append(f"{chemin} : type inconnu {t!r}")
    return err
