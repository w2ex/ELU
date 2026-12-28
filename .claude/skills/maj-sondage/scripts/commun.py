"""Outils communs aux scripts du skill /maj-sondage."""
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
DATA = ROOT / "data"
sys.path.insert(0, str(ROOT / "outils"))
import popularite_sondages as conv  # noqa: E402

SONDAGES = DATA / "sondages_mesures.csv"
CORPUS = DATA / "mesures_candidats.csv"
IMPACTS = DATA / "impacts_mesures.csv"
POPULARITE = DATA / "popularite_sondages.csv"
DOSSIERS = DATA / "dossiers.json"
CONSIGNES_VERIF = ROOT / "outils/consignes_sondages_aveugle.md"

# Format écrit par l'agent chercheur-sondages
COLS_RECHERCHE = ["id", "mesure", "correspondance", "question_sondage", "resultat", "pct_favorable", "institut",
                  "commanditaire", "date_terrain", "echantillon", "url", "commentaire"]
# Format de data/sondages_mesures.csv
COLS_SONDAGES = ["id", "candidat", "theme", "mesure", "correspondance", "question_sondage", "resultat", "pct_favorable",
                 "institut", "commanditaire", "date_terrain", "echantillon", "url", "commentaire",
                 "recherche_incomplete", "verif_correspondance", "sens", "exploitable", "verif_justification"]
COLS_VERIF_ENTREE = ["code", "mesure", "question_sondage", "resultat", "pct_favorable"]
COLS_VERIF_SORTIE = ["code", "correspondance", "sens", "exploitable", "justification"]
CORRESPONDANCES = ("exacte", "proche", "indirecte", "aucun")
FICHIERS_SUIVIS = [SONDAGES, IMPACTS, POPULARITE, CORPUS, DOSSIERS]

# Mentions d'électorats ou de partis à retirer des textes donnés au vérificateur aveugle
PARTIS = re.compile(r"\b(RN|LFI|NFP|PS|PCF|LR|EELV|UDI|LO|NPA|DLF|Modem|MoDem|Horizons)\b|Renaissance|Reconquête|"
                    r"Rassemblement national|France insoumise|Les Républicains|Les Écologistes|électeurs|électorat|"
                    r"sympathisants|proches de|partisans|gauche|droite|écologistes|macronistes|insoumis", re.I)


def lire_csv(chemin):
    with Path(chemin).open(encoding="utf-8") as fh:
        lecteur = csv.DictReader(fh)
        return lecteur.fieldnames or [], [{k: (v or "").strip() for k, v in r.items() if k} for r in lecteur]


def ecrire_csv(chemin, colonnes, lignes, tout_entre_guillemets=False):
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    with chemin.open("w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=colonnes, extrasaction="ignore",
                           quoting=csv.QUOTE_ALL if tout_entre_guillemets else csv.QUOTE_MINIMAL)
        w.writeheader()
        w.writerows({c: r.get(c, "") for c in colonnes} for r in lignes)


def empreinte():
    """Empreinte des fichiers de données concernés, pour détecter une modification entre deux étapes."""
    h = hashlib.sha256()
    for f in FICHIERS_SUIVIS:
        h.update(f.read_bytes() if f.exists() else b"")
    return h.hexdigest()


def lire_etat(T):
    return json.loads((Path(T) / "etat.json").read_text(encoding="utf-8"))


def ecrire_etat(T, etat):
    (Path(T) / "etat.json").write_text(json.dumps(etat, ensure_ascii=False, indent=1), encoding="utf-8")


def anonymiser(texte):
    """Retire les résultats par électorat ou par parti."""
    morceaux = [m.strip() for m in texte.split(";")]
    garde = [m for m in morceaux if not PARTIS.search(m)] or morceaux[:1]
    # Dans le morceau gardé, retire une parenthèse de détail par parti : « 86 % (PS 96 %, RN 75 %) »
    garde = [re.sub(r"\([^)]*\)", "", m).strip() if PARTIS.search(m) else m for m in garde]
    return " ; ".join(garde).strip()


def campagne(notes, impacts_par_id, dossiers):
    """Dossiers éligibles à la campagne : au moins une feuille dont l'effet moyen sur la popularité n'est pas nul."""
    def feuilles(n):
        if "feuille" in n:
            return [n["feuille"]]
        if n["type"] == "oui_non":
            return feuilles(n["oui"])
        return [f for o in n["options"] for f in feuilles(o["suite"])]
    eligibles = set()
    for d in dossiers:
        for f in feuilles(d["racine"]):
            if sum(notes.get(m, int(impacts_par_id[m]["popularite"])) for m in f["mesures"]) != 0:
                eligibles.add(d["id"])
                break
    return eligibles
